import {test} from 'node:test';
import assert from 'node:assert/strict';
import {eventsFrom, verifiedClaudeInvocation, verifiedCodexInvocation, verifiedQwenMcpInvocation, verifiedCrashDiagnosis} from '../integration/mcp-e2e-trace.mjs';

test('authenticated E2E trace verifier rejects model text without an MCP tool call', () => {
  assert.equal(verifiedClaudeInvocation([{type:'assistant',message:{content:[{type:'text',text:'I used debug_status'}]}}]), false);
  assert.equal(verifiedCodexInvocation([{type:'item.completed',item:{type:'agent_message',text:'MCP debug_status OK'}}]), false);
});

test('Claude requires matching structured tool invocation and successful tool result', () => {
  const invocation = {type:'assistant',message:{content:[{type:'tool_use',id:'tool-123',name:'mcp__qwen-dap-mcp__debug_status'}]}};
  assert.equal(verifiedClaudeInvocation([invocation]), false);
  assert.equal(verifiedClaudeInvocation([{type:'assistant',message:{content:[{type:'tool_use',id:'tool-123',name:'not-mcp__qwen-dap-mcp__debug_status'}]}},{type:'user',message:{content:[{type:'tool_result',tool_use_id:'tool-123',content:'ok'}]}}]),false);
  assert.equal(verifiedClaudeInvocation([invocation,{type:'user',message:{content:[{type:'tool_result',tool_use_id:'tool-123'}]}}]),false);
  assert.equal(verifiedClaudeInvocation([invocation,{type:'user',message:{content:[{type:'tool_result',tool_use_id:'other',content:'ok'}]}}]), false);
  assert.equal(verifiedClaudeInvocation([invocation,{type:'user',message:{content:[{type:'tool_result',tool_use_id:'tool-123',is_error:true}]}}]), false);
  assert.equal(verifiedClaudeInvocation([invocation,{type:'user',message:{content:[{type:'tool_result',tool_use_id:'tool-123',content:'status ok'}]}}]), true);
});

test('Codex requires a completed, error-free MCP tool call, not a started event', () => {
  const item = {type:'mcp_tool_call',server:'qwen-dap-mcp',tool:'debug_status',status:'completed',result:{content:[{type:'text',text:'status ok'}]}};
  assert.equal(verifiedCodexInvocation([{type:'item.started',item}]), false);
  assert.equal(verifiedCodexInvocation([{type:'item.completed',item:{...item,error:'failure'}}]), false);
  assert.equal(verifiedCodexInvocation([{type:'item.completed',item:{...item,status:'in_progress'}}]), false);
  assert.equal(verifiedCodexInvocation([{type:'item.completed',item:{...item,result:undefined}}]), false);
  assert.equal(verifiedCodexInvocation([{type:'item.completed',item:{...item,result:{isError:true,content:[{type:'text',text:'failure'}]}}}]),false);
  assert.equal(verifiedCodexInvocation([{type:'item.completed',item}]), true);
});

test('JSONL parser discards malformed lines without inventing successful tool events', () => {
  const events=eventsFrom('not-json\n'+JSON.stringify({type:'item.completed',item:{type:'agent_message',text:'did it'}})+'\n{broken}\n');
  assert.equal(events.length,1);
  assert.equal(verifiedCodexInvocation(events),false);
});

test('P3.05: Qwen single-line JSON array traces parse into flat events', () => {
  const events=eventsFrom(JSON.stringify([{type:'system',subtype:'init'},{type:'result',subtype:'success'}]));
  assert.equal(events.length,2);
  assert.equal(events[0].type,'system');
});

test('P3.05: Qwen MCP traces verify via direct name and via the deferred tool_call bridge', () => {
  const direct={type:'assistant',message:{content:[{type:'tool_use',id:'t1',name:'mcp__qwen-dap-mcp__debug_status'}]}};
  const directResult={type:'user',message:{content:[{type:'tool_result',tool_use_id:'t1',content:'status ok'}]}};
  assert.equal(verifiedQwenMcpInvocation([direct,directResult]),true);
  const bridged={type:'assistant',message:{content:[{type:'tool_use',id:'t2',name:'tool_call',input:{name:'mcp__qwen-dap-mcp__debug_this_crash',arguments:{mode:'lldb-dap'}}}]}};
  const bridgedResult={type:'user',message:{content:[{type:'tool_result',tool_use_id:'t2',content:'{"diagnosis":{}}'}]}};
  assert.equal(verifiedQwenMcpInvocation([bridged,bridgedResult],'debug_this_crash'),true);
  assert.equal(verifiedQwenMcpInvocation([bridged,bridgedResult]),false,'the default tool must not match a different tool call');
  assert.equal(verifiedQwenMcpInvocation([bridged]),false,'a tool_use without a successful result is not evidence');
  const failed={type:'user',message:{content:[{type:'tool_result',tool_use_id:'t2',is_error:true,content:'boom'}]}};
  assert.equal(verifiedQwenMcpInvocation([bridged,failed],'debug_this_crash'),false);
  const prose={type:'assistant',message:{content:[{type:'text',text:'I used mcp__qwen-dap-mcp__debug_this_crash'}]}};
  assert.equal(verifiedQwenMcpInvocation([prose],'debug_this_crash'),false,'model prose alone never counts');
});

test('P3.05: crash diagnosis requires fault evidence in the successful tool result, not prose', () => {
  const call={type:'assistant',message:{content:[{type:'tool_use',id:'c1',name:'tool_call',input:{name:'mcp__qwen-dap-mcp__debug_this_crash'}}]}};
  const evidence={type:'user',message:{content:[{type:'tool_result',tool_use_id:'c1',content:'{"diagnosis":{"faultLocation":{"function":"crash_marker"}},"projectFrame":{"function":"crash_marker"}}'}]}};
  assert.equal(verifiedCrashDiagnosis([call,evidence]),true);
  const proseOnly={type:'user',message:{content:[{type:'tool_result',tool_use_id:'c1',content:'crash_marker crashes on a null pointer'}]}};
  assert.equal(verifiedCrashDiagnosis([call,proseOnly]),false,'prose without structured faultLocation is not a diagnosis');
  const wrongTool={type:'assistant',message:{content:[{type:'tool_use',id:'c2',name:'tool_call',input:{name:'mcp__qwen-dap-mcp__debug_status'}}]}};
  assert.equal(verifiedCrashDiagnosis([wrongTool,evidence]),false);
  const errorResult={type:'user',message:{content:[{type:'tool_result',tool_use_id:'c1',is_error:true,content:'crash_marker faultLocation'}]}};
  assert.equal(verifiedCrashDiagnosis([call,errorResult]),false);
});
