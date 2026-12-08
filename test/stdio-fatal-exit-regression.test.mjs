import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const serverPath=fileURLToPath(new URL('../src/index.js',import.meta.url));

function launchServer(){
    const child=spawn(process.execPath,[serverPath],{stdio:['pipe','pipe','pipe'],env:{
        ...process.env,QWEN_DAP_MCP_PROFILE:'inspect',QWEN_DAP_MCP_HOL_GUARD:'0',QWEN_DAP_MCP_TOOLSET:'agent'
    },windowsHide:true});
    let stderr='';
    child.stderr.setEncoding('utf8');
    child.stderr.on('data',chunk=>{stderr+=chunk;});
    return {child,get stderr(){return stderr;}};
}

function waitForExit(child,timeoutMs=10000){
    return new Promise((resolve,reject)=>{
        const timer=setTimeout(()=>{child.kill('SIGKILL');reject(new Error('server did not exit after fatal stdio error'));},timeoutMs);
        // 'close' (not 'exit') so buffered stderr data is drained before asserting.
        child.once('close',(code,signal)=>{clearTimeout(timer);resolve({code,signal});});
    });
}

test('regression: schema-invalid stdio line exits the server fatally instead of lingering as a dead server',{timeout:30000},async()=>{
    const client=launchServer();
    const exited=waitForExit(client.child);
    client.child.stdin.write('{"jsonrpc":"2.0","id":1}\n');
    const result=await exited;
    assert.equal(result.code,1,'Fatal stdio transport error must exit with code 1');
    assert.match(client.stderr,/MCP stdio server error/,'The fatal error must be recorded on stderr');
});

test('regression: malformed JSON line is skipped without killing the server',{timeout:30000},async()=>{
    const {child}=launchServer();
    try{
        child.stdin.write('not-a-json-envelope\n');
        const pending=new Promise((resolve,reject)=>{
            const timer=setTimeout(()=>reject(new Error('no initialize response after malformed line')),10000);
            let buffer='';
            child.stdout.setEncoding('utf8');
            child.stdout.on('data',chunk=>{
                buffer+=chunk;
                let index;
                while((index=buffer.indexOf('\n'))>=0){
                    const line=buffer.slice(0,index);
                    buffer=buffer.slice(index+1);
                    if(!line.trim())continue;
                    let msg;
                    try{msg=JSON.parse(line);}catch{continue;}
                    if(msg.id===1){clearTimeout(timer);resolve(msg);return;}
                }
            });
        });
        child.stdin.write(JSON.stringify({jsonrpc:'2.0',id:1,method:'initialize',params:{
            protocolVersion:'2025-11-25',capabilities:{},clientInfo:{name:'fatal-exit-regression',version:'0.0.0'}
        }})+'\n');
        const response=await pending;
        assert.equal(response.result?.serverInfo?.name,'qwen-dap-mcp');
        assert.equal(child.exitCode,null,'Server must survive a skippable malformed line');
    }finally{
        child.stdin.end();
        child.kill();
    }
});