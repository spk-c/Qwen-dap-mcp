// Rich deterministic DAP adapter for testing the real runtime paths of
// DapSession: data/function/instruction/exception breakpoints, evaluate,
// step-back commands, the GDB variables paging retry, and the full
// runtimeSnapshot collection paths (locals dedupe, registers, disassembly,
// modules, exception info, collectionErrors). Never launches a target.
//
// Behaviour is switched deterministically through environment flags:
//   RICH_INITIALIZE_FAIL      initialize answers success:false
//   RICH_LAUNCH_FAIL          launch/attach answers success:false
//   RICH_GDB_DEFER            first GDB configurationDone rejects with
//                             "launch or attach not specified" (deferred form)
//   RICH_GDB_CONF_FAIL        GDB configurationDone rejects with another error
//   RICH_PAUSE_FAIL           pause answers success:false
//   RICH_STOP_OTHER_THREAD    pause emits a foreign-thread stop before the match
//   RICH_GDB_PAGING_RETRY     GDB variables with paging answer
//                             "list index out of range" once
//   RICH_VARIABLES_THROW      variables for Locals/Registers throw
//   RICH_MODULES_THROW        modules throws
//   RICH_DISASSEMBLE_THROW    disassemble throws
//   RICH_LAUNCH_STOP_REASON   reason of the entry stopped event (default "entry")
//   RICH_TWO_THREADS          threads returns a second thread
//   RICH_CONTINUE_END         continue answers continued + this event ("exited"
//                             or "terminated") instead of continued + stopped
//   RICH_PAUSE_SILENT         pause never answers (timeout path)
//   RICH_STATE_FAIL           continue/next/stepIn/stepOut/reverseContinue/
//                             stepBack answer success:false
//   RICH_NO_ENTRY_STOP        launch does not emit the entry stopped event
//   RICH_DISCONNECT_EXIT      disconnect exits the adapter without answering
let input = Buffer.alloc(0);
let launched;
let configured = false;
let replySeq = 0;
let adapterId = '';
let gdbPagingRetryPending = process.env.RICH_GDB_PAGING_RETRY === '1';
let gdbDeferRejected = false;

const send = (message) => {
  const payload = Buffer.from(JSON.stringify(message), 'utf8');
  process.stdout.write(Buffer.concat([Buffer.from('Content-Length: ' + payload.length + '\r\n\r\n'), payload]));
};
const response = (request, body = {}) => send({
  seq: ++replySeq, type: 'response', request_seq: request.seq, success: true,
  command: request.command, body,
});
const error = (request, message) => send({
  seq: ++replySeq, type: 'response', request_seq: request.seq, success: false,
  command: request.command, message,
});
const event = (name, body) => send({ seq: ++replySeq, type: 'event', event: name, body });

function finishLaunch() {
  const request = launched;
  launched = undefined;
  response(request);
  if (process.env.RICH_NO_ENTRY_STOP !== '1') {
    event('stopped', {
      threadId: 1,
      reason: process.env.RICH_LAUNCH_STOP_REASON ?? 'entry',
      allThreadsStopped: true,
    });
  }
}

function stoppedFor(threadId, reason) {
  event('stopped', { threadId, reason, allThreadsStopped: true });
}

function onRequest(request) {
  const args = request.arguments ?? {};
  if (request.command === 'initialize') {
    if (process.env.RICH_INITIALIZE_FAIL === '1') {
      return error(request, 'initialize failed');
    }
    adapterId = args.adapterID ?? '';
    return response(request, {
      supportsConfigurationDoneRequest: true,
      supportsStepBack: true,
      supportsFunctionBreakpoints: true,
      supportsInstructionBreakpoints: true,
      supportsDataBreakpoints: true,
      supportsModulesRequest: true,
      supportsDisassembleRequest: true,
      supportsReadMemoryRequest: true,
      supportsExceptionInfoRequest: true,
    });
  }
  if (request.command === 'launch' || request.command === 'attach') {
    if (process.env.RICH_LAUNCH_FAIL === '1') {
      return error(request, 'launch failed');
    }
    launched = request;
    if (adapterId !== 'gdb')
      event('initialized');
    if (configured)
      finishLaunch();
    return undefined;
  }
  if (request.command === 'configurationDone') {
    if (adapterId === 'gdb') {
      if (process.env.RICH_GDB_CONF_FAIL === '1') {
        return error(request, 'configuration rejected');
      }
      if (process.env.RICH_GDB_DEFER === '1' && !gdbDeferRejected) {
        gdbDeferRejected = true;
        return error(request, 'launch or attach not specified');
      }
    }
    response(request);
    configured = true;
    if (launched)
      finishLaunch();
    return undefined;
  }
  if (request.command === 'disconnect') {
    if (process.env.RICH_DISCONNECT_EXIT === '1') {
      process.exit(0);
    }
    response(request);
    setTimeout(() => process.exit(0), 20);
    return undefined;
  }
  if (request.command === 'setBreakpoints') {
    return response(request, {
      breakpoints: (args.breakpoints ?? []).map((breakpoint) => ({ verified: true, line: breakpoint.line })),
    });
  }
  if (request.command === 'setFunctionBreakpoints' || request.command === 'setInstructionBreakpoints') {
    return response(request, { breakpoints: (args.breakpoints ?? []).map(() => ({ verified: true })) });
  }
  if (request.command === 'setDataBreakpoints') {
    return response(request, { breakpoints: (args.breakpoints ?? []).map((breakpoint) => ({ ...breakpoint, verified: true })) });
  }
  if (request.command === 'dataBreakpointInfo') {
    return response(request, { dataId: '0x7ff60900', description: args.name ?? '', canPersist: true, variablesReference: 0 });
  }
  if (request.command === 'setExceptionBreakpoints') {
    return response(request, { breakpoints: (args.filters ?? []).map(() => ({ verified: true, breakMode: 'automatic' })) });
  }
  if (request.command === 'evaluate') {
    return response(request, { result: '42', type: 'int', variablesReference: 0, evaluateName: args.expression ?? '', memoryReference: '0x0' });
  }
  if (request.command === 'pause') {
    if (process.env.RICH_PAUSE_FAIL === '1') {
      return error(request, 'pause failed');
    }
    if (process.env.RICH_PAUSE_SILENT === '1') {
      return undefined;
    }
    response(request);
    if (process.env.RICH_STOP_OTHER_THREAD === '1')
      event('stopped', { threadId: 2, reason: 'pause', allThreadsStopped: false });
    stoppedFor(1, 'pause');
    return undefined;
  }
  if (request.command === 'continue') {
    if (process.env.RICH_STATE_FAIL === '1')
      return error(request, 'mutation failed');
    response(request);
    event('continued', { threadId: 1, allThreadsContinued: true });
    if (process.env.RICH_CONTINUE_END === 'exited' || process.env.RICH_CONTINUE_END === 'terminated') {
      event(process.env.RICH_CONTINUE_END, { threadId: 1 });
    }
    else {
      stoppedFor(1, 'breakpoint');
    }
    return undefined;
  }
  if (request.command === 'next' || request.command === 'stepIn' || request.command === 'stepOut'
    || request.command === 'reverseContinue' || request.command === 'stepBack') {
    if (process.env.RICH_STATE_FAIL === '1')
      return error(request, 'mutation failed');
    response(request);
    stoppedFor(1, 'step');
    return undefined;
  }
  if (request.command === 'threads') {
    const threads = [{ id: 1, name: 'mock-thread' }];
    if (process.env.RICH_TWO_THREADS === '1')
      threads.push({ id: 2, name: 'mock-worker' });
    return response(request, { threads });
  }
  if (request.command === 'stackTrace') {
    return response(request, {
      stackFrames: [{ id: 1, name: 'mock-main', line: 1, column: 1, instructionPointerReference: '0x7ff60900' }],
      totalFrames: 1,
    });
  }
  if (request.command === 'scopes') {
    return response(request, {
      scopes: [
        { name: 'Locals', variablesReference: 100, expensive: false },
        { name: 'Registers', variablesReference: 200, expensive: false },
        { name: 'Statics', variablesReference: 300, expensive: false },
      ],
    });
  }
  if (request.command === 'variables') {
    if (adapterId === 'gdb' && gdbPagingRetryPending
      && (args.start !== undefined || args.count !== undefined)) {
      gdbPagingRetryPending = false;
      return error(request, 'list index out of range');
    }
    if (args.variablesReference === 100) {
      if (process.env.RICH_VARIABLES_THROW === '1')
        return error(request, 'locals unreadable');
      return response(request, {
        variables: [
          { name: 'x', value: '1', type: 'int', variablesReference: 0 },
          { name: 'x', value: '1', type: 'int', variablesReference: 0 },
          { name: 'y', value: '2', type: 'int', variablesReference: 0 },
        ],
      });
    }
    if (args.variablesReference === 200) {
      if (process.env.RICH_VARIABLES_THROW === '1')
        return error(request, 'registers unreadable');
      return response(request, {
        variables: [{ name: 'eax', value: '0x0', type: 'uint', variablesReference: 0 }],
      });
    }
    return response(request, { variables: [] });
  }
  if (request.command === 'modules') {
    if (process.env.RICH_MODULES_THROW === '1')
      return error(request, 'modules unavailable');
    return response(request, {
      modules: [
        { id: 1, name: 'app.exe', path: '/tmp/app.exe', isUserProvided: true },
        { id: 2, name: 'libc.so', path: '/lib/libc.so', isUserProvided: false },
      ],
    });
  }
  if (request.command === 'disassemble') {
    if (process.env.RICH_DISASSEMBLE_THROW === '1')
      return error(request, 'disassemble failed');
    return response(request, {
      instructions: [{ instructionPointerReference: '0x7ff60900', machineInstruction: '0x90', instructionBytes: '90' }],
    });
  }
  if (request.command === 'readMemory') {
    return response(request, { address: args.memoryReference ?? '0x0', unreadableBytes: 0, data: 'AQIDBA==' });
  }
  if (request.command === 'exceptionInfo') {
    return response(request, { exceptionId: 'SIGSEGV', description: 'Segmentation fault', breakMode: 'automatic', details: { address: '0x0' } });
  }
  return response(request);
}

process.stdin.on('data', (chunk) => {
  input = Buffer.concat([input, chunk]);
  while (true) {
    const i = input.indexOf('\r\n\r\n');
    if (i < 0)
      return;
    const h = input.subarray(0, i).toString('ascii');
    const m = /Content-Length:\s*(\d+)/i.exec(h);
    if (!m)
      process.exit(2);
    const count = Number(m[1]);
    if (input.length < i + 4 + count)
      return;
    const request = JSON.parse(input.subarray(i + 4, i + 4 + count).toString('utf8'));
    input = input.subarray(i + 4 + count);
    onRequest(request);
  }
});