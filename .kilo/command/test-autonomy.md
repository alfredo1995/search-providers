# Test Autonomous Execution

## Purpose
Validate autonomous execution capabilities including background processes, scheduling, wakeup, failure recovery, and parallelism.

## Usage
```
kilo test-autonomy
```

## Script
```bash
npm run test:autonomy
```

## Test Scenarios

### 1. Background Processes
- Start dev server in background
- Verify it's accessible via HTTP
- Check process monitoring
- Test graceful shutdown

### 2. Scheduling & Wakeup
- Schedule cron task
- Verify execution at scheduled time
- Test wakeup after delay
- Validate persistence across restarts

### 3. Failure Recovery
- Simulate process crash
- Verify automatic restart
- Check state persistence
- Validate error logging

### 4. Session Resumption
- Pause long-running task
- Resume after interruption
- Verify context preservation
- Check checkpoint restoration

### 5. Checkpoints
- Create checkpoint during execution
- Restore from checkpoint
- Verify state consistency

### 6. Parallelism
- Run multiple tasks concurrently
- Verify resource isolation
- Check for race conditions
- Validate output aggregation

### 7. Delegation
- Delegate task to subagent
- Verify result return
- Check context isolation
- Validate parallel delegation

### 8. Agent Manager
- Create worktree session
- Move between sections
- Verify worktree isolation
- Test merge/PR workflow

### 9. Worktrees
- Create git worktree
- Verify branch isolation
- Test concurrent worktrees
- Validate cleanup

### 10. Context Management
- Test context compaction
- Verify memory limits
- Check token usage
- Validate summary generation

### 11. Auto-Approve
- Test auto-approve for safe operations
- Verify destructive operations still require confirmation
- Check financial operations protection
- Validate credential change protection

### 12. Persistence After VS Code Restart
- Restart VS Code
- Verify background processes survive
- Check scheduled tasks persist
- Validate session state recovery

## Expected Output
- Pass/fail for each scenario
- Performance metrics
- Resource usage
- Any failures with details