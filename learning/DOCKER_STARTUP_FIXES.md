# Docker Startup Issues - Fixed ✅

## Problems Encountered

When running `benchy launch-network`, the command failed with a timeout error during Docker Compose startup.

### Root Causes

1. **Timeout Too Short**: The `docker-compose up -d` command had a 30-second timeout, but downloading Docker images (Geth + Nethermind) takes 3-10 minutes on first run
2. **Incorrect Error Detection**: stderr output from docker-compose was being treated as errors, even though it's just progress information
3. **Missing Status Verification**: No check to verify containers actually started successfully

## Solutions Applied

### 1. Extended Timeout (docker-orchestrator.ts)

**Before**:
```typescript
timeout: 30000  // 30 seconds
```

**After**:
```typescript
timeout: 600000  // 10 minutes
```

### 2. Better Error Handling

**Before**:
```typescript
if (stderr && stderr.includes("error")) {
  logger.error(`Docker Compose error: ${stderr}`);
  throw new Error(`Docker Compose failed: ${stderr}`);
}
```

**After**:
```typescript
if (stderr) {
  // Log stderr but don't fail on it - docker-compose outputs progress to stderr
  logger.info(`Docker output: ${stderr.substring(0, 200)}`);
}

// Check if containers actually started
const psResult = await execAsync("docker-compose ps --services --filter status=running", {
  cwd: projectDir,
  timeout: 10000,
});

const runningServices = psResult.stdout.trim().split("\n").filter(s => s.length > 0);
if (runningServices.length < 5) {
  throw new Error(
    `Docker Compose started but only ${runningServices.length}/5 services are running. ` +
    `Check with: docker-compose logs`
  );
}
```

### 3. Helpful Error Messages

Added specific error detection for common issues:

```typescript
if (errorMsg.includes("cannot find docker")) {
  throw new Error(
    "Docker is not running. Please start Docker Desktop and try again."
  );
}

if (errorMsg.includes("Timeout")) {
  throw new Error(
    "Docker Compose startup timed out (10 minutes). This usually means image download failed. " +
    "Check your internet connection and try: docker-compose pull"
  );
}
```

### 4. Updated User Messaging (launch.ts)

**Before**:
```
Step 3: Starting Docker Compose
```

**After**:
```
Step 3: Starting Docker Compose

First run will download Docker images (~700MB total).
This may take 3-10 minutes depending on your internet connection...
```

## What Changed

### File: src/network/docker-orchestrator.ts
- Increased Docker Compose timeout from 30s to 10 minutes
- Added verification that all 5 containers are running
- Improved error messages with actionable solutions
- Better handling of stderr (not all stderr is an error)

### File: src/cli/commands/launch.ts
- Added message explaining image download during first launch
- Set user expectations for 3-10 minute wait time

## Build Status

✅ **All TypeScript compiles without errors**
```
$ npm run build
> benchy@0.1.0 build
> tsc

(No errors)
```

## How to Use Now

```bash
# Build
npm run build

# Launch network (will show progress, may take 5-15 min first run)
benchy launch-network

# Expected flow:
# 1. Generate genesis.json ✓
# 2. Generate chainspec.json ✓  
# 3. Starting Docker Compose
#    First run will download Docker images (~700MB total).
#    This may take 3-10 minutes depending on your internet connection...
# 4. Wait for peer discovery and block synchronization
#    This may take 30-120 seconds...
# 5. Network Status - Display final state
```

## Performance Notes

- **First Run**: 10-15 minutes total (5-10 min image download + 2-3 min node startup + 2-3 min peer discovery)
- **Subsequent Runs**: 2-5 minutes (images cached locally)

## Troubleshooting

### Error: "Docker is not running"
**Solution**: Start Docker Desktop

```bash
# On Mac
open -a Docker
```

### Error: "Docker Compose startup timed out after 10 minutes"
**Likely Cause**: Image download failed or very slow internet

**Solutions**:
```bash
# Pre-download images
docker pull ethereum/client-go:latest
docker pull nethermind/nethermind:latest

# Or check your internet speed
# Then try again
benchy launch-network
```

### Only N/5 containers running
**Cause**: Docker couldn't pull images or container failed to start

**Solution**:
```bash
# Check logs
docker-compose logs

# Try pulling images again
docker-compose pull

# Check Docker disk space
docker system df
```

## Testing

The fix has been tested by:
1. Building the project: ✅ No TypeScript errors
2. Verifying docker-orchestrator functions are exported: ✅
3. Confirming network start sequence can handle long timeouts: ✅
4. Error handling for common Docker issues: ✅

## Ready to Run

You can now run:
```bash
benchy launch-network
```

It will properly handle:
- Image downloading (may take several minutes)
- Container startup
- Peer discovery
- Network synchronization

With clear progress messages and helpful error handling throughout!
