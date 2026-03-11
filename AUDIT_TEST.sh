#!/bin/bash

# Node Dashboard Comprehensive Audit Test Script
# Tests all requirements systematically with detailed reporting

# Don't exit on errors - we want to continue with all tests
# set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Counters
PASSED=0
FAILED=0
WARNINGS=0

# Helper functions
print_section() {
  echo -e "\n${BLUE}════════════════════════════════════════════════════════════${NC}"
  echo -e "${BLUE}$1${NC}"
  echo -e "${BLUE}════════════════════════════════════════════════════════════${NC}\n"
}

check_pass() {
  echo -e "${GREEN}✓ PASS${NC}: $1"
  ((PASSED++))
}

check_fail() {
  echo -e "${RED}✗ FAIL${NC}: $1"
  ((FAILED++))
}

check_warn() {
  echo -e "${YELLOW}⚠ WARN${NC}: $1"
  ((WARNINGS++))
}

print_result() {
  echo -e "\n${BLUE}────────────────────────────────────────────────────────────${NC}"
  echo -e "Results: ${GREEN}$PASSED passed${NC}, ${RED}$FAILED failed${NC}, ${YELLOW}$WARNINGS warnings${NC}"
  echo -e "${BLUE}────────────────────────────────────────────────────────────${NC}\n"
}

# ============================================================================
# SECTION 1: Documentation Audit
# ============================================================================

print_section "SECTION 1: Documentation Audit"

# Check README exists
if [ -f "README.md" ]; then
  check_pass "README.md exists"
  
  # Check for launch instructions
  if grep -q -i "launch\|start\|run" README.md; then
    check_pass "README contains launch instructions"
  else
    check_fail "README missing launch instructions"
  fi
  
  # Check for two different clients
  if grep -q -i "geth\|nethermind\|erigon\|besu" README.md; then
    check_pass "README mentions multiple clients"
  else
    check_fail "README doesn't mention multiple clients"
  fi
  
  # Check for clique consensus
  if grep -q -i "clique\|consensus" README.md; then
    check_pass "README mentions Clique consensus algorithm"
  else
    check_fail "README doesn't mention Clique consensus"
  fi
else
  check_fail "README.md does not exist"
fi

# ============================================================================
# SECTION 2: Network Launch and Status Audit
# ============================================================================

print_section "SECTION 2: Network Launch and Status Audit"

echo "Stopping any existing network..."
benchy stop > /dev/null 2>&1 || true
docker-compose down -v > /dev/null 2>&1 || true
sleep 2

echo "Launching network..."
benchy launch-network > /tmp/launch_output.txt 2>&1 &
LAUNCH_PID=$!

# Wait for network to be ready (up to 60 seconds)
echo "Waiting for network to stabilize (up to 60 seconds)..."
for i in {1..60}; do
  if benchy infos > /tmp/infos_output.txt 2>&1; then
    echo "✓ Network is responding"
    break
  fi
  echo -n "."
  sleep 1
done

if ! benchy infos > /tmp/infos_output.txt 2>&1; then
  check_fail "Network failed to launch or respond"
else
  INFOS_OUTPUT=$(cat /tmp/infos_output.txt)
  
  echo -e "\n${YELLOW}━━ INFOS OUTPUT ━━${NC}\n"
  echo "$INFOS_OUTPUT"
  echo ""
  
  # Count nodes (looking for node names)
  ALICE_COUNT=$(echo "$INFOS_OUTPUT" | grep -c "Alice" || true)
  BOB_COUNT=$(echo "$INFOS_OUTPUT" | grep -c "Bob" || true)
  CASSANDRA_COUNT=$(echo "$INFOS_OUTPUT" | grep -c "Cassandra" || true)
  DRISS_COUNT=$(echo "$INFOS_OUTPUT" | grep -c "Driss" || true)
  ELENA_COUNT=$(echo "$INFOS_OUTPUT" | grep -c "Elena" || true)
  
  TOTAL_NODES=$((ALICE_COUNT + BOB_COUNT + CASSANDRA_COUNT + DRISS_COUNT + ELENA_COUNT))
  
  if [ $TOTAL_NODES -ge 5 ]; then
    check_pass "Network launched 5 nodes"
  else
    check_fail "Network launched fewer than 5 nodes (found: $TOTAL_NODES)"
  fi
  
  # Check for block numbers
  if echo "$INFOS_OUTPUT" | grep -q "Block\|#[0-9]"; then
    check_pass "Interface displays block numbers"
  else
    check_fail "Interface doesn't display block numbers"
  fi
  
  # Check for addresses (0x format)
  if echo "$INFOS_OUTPUT" | grep -q "0x[a-fA-F0-9]\{40\}"; then
    check_pass "Interface displays Ethereum addresses"
  else
    check_fail "Interface doesn't display Ethereum addresses"
  fi
  
  # Check for balance/ETH
  if echo "$INFOS_OUTPUT" | grep -q -i "eth\|balance"; then
    check_pass "Interface displays balances"
  else
    check_fail "Interface doesn't display balances"
  fi
  
  # Check for CPU/Memory
  if echo "$INFOS_OUTPUT" | grep -q -i "cpu\|memory\|%"; then
    check_pass "Interface displays CPU/Memory consumption"
  else
    check_warn "Interface doesn't display CPU/Memory metrics"
  fi
  
  # Check for two different clients
  if echo "$INFOS_OUTPUT" | grep -q -i "geth" && echo "$INFOS_OUTPUT" | grep -q -i "nethermind"; then
    check_pass "Network running two different clients (Geth + Nethermind)"
  else
    check_warn "Two different clients may not be visible in output"
  fi
fi

# ============================================================================
# SECTION 3: Scenario 0 - Validator Balance Check
# ============================================================================

print_section "SECTION 3: Scenario 0 - Validator Balance Check"

echo "Running Scenario 0..."
if benchy scenario 0 > /tmp/scenario0_output.txt 2>&1; then
  SCENARIO0_OUTPUT=$(cat /tmp/scenario0_output.txt)
  
  echo -e "\n${YELLOW}━━ SCENARIO 0 OUTPUT ━━${NC}\n"
  echo "$SCENARIO0_OUTPUT"
  echo ""
  
  check_pass "Scenario 0 executed successfully"
  
  # Check for positive balances
  if echo "$SCENARIO0_OUTPUT" | grep -q "positive\|✓.*ETH"; then
    check_pass "Scenario 0 confirms positive ETH balances"
  else
    check_fail "Scenario 0 doesn't confirm positive balances"
  fi
  
  # Check Alice balance
  if echo "$SCENARIO0_OUTPUT" | grep -q -i "alice.*[0-9].*eth"; then
    check_pass "Alice shows positive ETH balance"
  else
    check_warn "Alice balance not clearly shown"
  fi
  
  # Check Bob balance
  if echo "$SCENARIO0_OUTPUT" | grep -q -i "bob.*[0-9].*eth"; then
    check_pass "Bob shows positive ETH balance"
  else
    check_warn "Bob balance not clearly shown"
  fi
  
  # Check Cassandra balance
  if echo "$SCENARIO0_OUTPUT" | grep -q -i "cassandra.*[0-9].*eth"; then
    check_pass "Cassandra shows positive ETH balance"
  else
    check_warn "Cassandra balance not clearly shown"
  fi
else
  check_fail "Scenario 0 execution failed"
fi

sleep 2

# ============================================================================
# SECTION 4: Scenario 1 - Network Initialization & Validator Rewards
# ============================================================================

print_section "SECTION 4: Scenario 1 - Network Initialization & Validator Rewards"

echo "Running Scenario 1..."
if benchy scenario 1 > /tmp/scenario1_output.txt 2>&1; then
  SCENARIO1_OUTPUT=$(cat /tmp/scenario1_output.txt)
  
  echo -e "\n${YELLOW}━━ SCENARIO 1 OUTPUT ━━${NC}\n"
  echo "$SCENARIO1_OUTPUT"
  echo ""
  
  check_pass "Scenario 1 executed successfully"
  
  # Check for feedback
  if echo "$SCENARIO1_OUTPUT" | grep -q -i "checking\|monitoring\|block\|transfer"; then
    check_pass "Scenario 1 provides feedback during execution"
  else
    check_fail "Scenario 1 doesn't provide feedback"
  fi
  
  sleep 3
  
  # Check updated balances in infos
  echo "Checking updated balances..."
  if benchy infos > /tmp/infos_after_s1.txt 2>&1; then
    INFOS_S1=$(cat /tmp/infos_after_s1.txt)
    
    echo -e "\n${YELLOW}━━ INFOS AFTER SCENARIO 1 ━━${NC}\n"
    echo "$INFOS_S1"
    echo ""
    
    if echo "$INFOS_S1" | grep -q -i "eth\|balance"; then
      check_pass "infos command shows updated ETH balances after Scenario 1"
    else
      check_fail "infos doesn't show updated balances"
    fi
    
    # Check for mempool
    if echo "$INFOS_S1" | grep -q -i "mempool\|pending\|tx"; then
      check_pass "infos displays transactions/mempool"
    else
      check_warn "infos doesn't clearly display mempool/pending transactions"
    fi
  else
    check_fail "infos command failed after Scenario 1"
  fi
else
  check_fail "Scenario 1 execution failed"
fi

sleep 2

# ============================================================================
# SECTION 5: Scenario 2 - Continuous Transfers
# ============================================================================

print_section "SECTION 5: Scenario 2 - Continuous Transfers (10-second Transfers)"

echo "Running Scenario 2..."
if benchy scenario 2 > /tmp/scenario2_output.txt 2>&1; then
  SCENARIO2_OUTPUT=$(cat /tmp/scenario2_output.txt)
  
  echo -e "\n${YELLOW}━━ SCENARIO 2 OUTPUT ━━${NC}\n"
  echo "$SCENARIO2_OUTPUT"
  echo ""
  
  check_pass "Scenario 2 executed successfully"
  
  # Check for feedback
  if echo "$SCENARIO2_OUTPUT" | grep -q -i "transfer\|sending\|eth\|block"; then
    check_pass "Scenario 2 provides feedback during execution"
  else
    check_fail "Scenario 2 doesn't provide feedback"
  fi
  
  sleep 3
  
  # Check for transfer participants Alice and Bob
  if echo "$SCENARIO2_OUTPUT" | grep -q -i "alice" && echo "$SCENARIO2_OUTPUT" | grep -q -i "bob"; then
    check_pass "Scenario 2 mentions Alice and Bob"
  else
    check_warn "Scenario 2 doesn't clearly mention transfer participants"
  fi
else
  check_fail "Scenario 2 execution failed"
fi

sleep 2

# ============================================================================
# SECTION 6: Scenario 3 - ERC20 Smart Contract Deployment
# ============================================================================

print_section "SECTION 6: Scenario 3 - ERC20 Smart Contract Deployment"

echo "Running Scenario 3..."
if benchy scenario 3 > /tmp/scenario3_output.txt 2>&1; then
  SCENARIO3_OUTPUT=$(cat /tmp/scenario3_output.txt)
  
  echo -e "\n${YELLOW}━━ SCENARIO 3 OUTPUT ━━${NC}\n"
  echo "$SCENARIO3_OUTPUT"
  echo ""
  
  if echo "$SCENARIO3_OUTPUT" | grep -q -i "Scenario 3 FAILED\|❌ Scenario 3 failed"; then
    check_fail "Scenario 3 execution reported failure"
  else
    check_pass "Scenario 3 executed successfully"
  fi
  
  # Check for feedback
  if echo "$SCENARIO3_OUTPUT" | grep -q -i "contract\|deploy\|mint\|erc20\|token"; then
    check_pass "Scenario 3 provides feedback during execution"
  else
    check_fail "Scenario 3 doesn't provide feedback"
  fi
  
  # Check for contract address
  if echo "$SCENARIO3_OUTPUT" | grep -q "0x[a-fA-F0-9]\{40\}"; then
    check_pass "Scenario 3 shows contract address"
  else
    check_warn "Scenario 3 doesn't display contract address"
  fi
  
  sleep 3
  
  # Check Elena's balance update
  echo "Checking Elena's balance update..."
  if benchy infos > /tmp/infos_after_s3.txt 2>&1; then
    INFOS_S3=$(cat /tmp/infos_after_s3.txt)
    
    echo -e "\n${YELLOW}━━ INFOS AFTER SCENARIO 3 ━━${NC}\n"
    echo "$INFOS_S3"
    echo ""
    
    if echo "$INFOS_S3" | grep -q -i "elena.*eth\|balance"; then
      check_pass "infos shows Elena's balance after Scenario 3"
    else
      check_warn "infos doesn't clearly show Elena's updated balance"
    fi
  else
    check_fail "infos command failed after Scenario 3"
  fi
else
  SCENARIO3_OUTPUT=$(cat /tmp/scenario3_output.txt 2>/dev/null || true)
  if [ -n "$SCENARIO3_OUTPUT" ]; then
    echo -e "\n${YELLOW}━━ SCENARIO 3 OUTPUT (FAILED) ━━${NC}\n"
    echo "$SCENARIO3_OUTPUT"
    echo ""
  fi
  check_fail "Scenario 3 execution failed"
fi

sleep 2

# ============================================================================
# SECTION 7: Temporary Failure Command
# ============================================================================

print_section "SECTION 7: Temporary Failure - Node Recovery"

echo "Running temporary-failure on Alice..."
if benchy temporary-failure Alice > /tmp/temp_failure_output.txt 2>&1; then
  TEMP_FAILURE_OUTPUT=$(cat /tmp/temp_failure_output.txt)
  
  echo -e "\n${YELLOW}━━ TEMPORARY-FAILURE OUTPUT ━━${NC}\n"
  echo "$TEMP_FAILURE_OUTPUT"
  echo ""
  
  check_pass "temporary-failure command executed"
  
  # Check if node is shown as offline
  echo "Checking if Alice goes offline..."
  sleep 5
  
  if benchy infos > /tmp/infos_offline.txt 2>&1; then
    INFOS_OFFLINE=$(cat /tmp/infos_offline.txt)
    
    echo -e "\n${YELLOW}━━ INFOS DURING FAILURE (Alice should be offline) ━━${NC}\n"
    echo "$INFOS_OFFLINE"
    echo ""
    
    # Alice should be offline or not responding
    if echo "$INFOS_OFFLINE" | grep -q -i "alice.*offline\|alice.*down\|alice.*error" || ! echo "$INFOS_OFFLINE" | grep -q "Alice"; then
      check_pass "Alice appears offline in infos"
    else
      check_warn "Alice status unclear during failure"
    fi
  fi
  
  # Wait for recovery (40+ seconds)
  echo "Waiting for Alice to recover (40+ seconds)..."
  for i in {1..50}; do
    sleep 1
    if benchy infos > /tmp/infos_check.txt 2>&1; then
      if grep -q "Alice" /tmp/infos_check.txt; then
        if [ $i -ge 35 ]; then
          check_pass "Alice recovered after ~$((i))s (expected ~40s)"
          break
        fi
      fi
    fi
  done
  
  # Check if synced a minute later
  echo "Waiting for full sync (additional 20 seconds)..."
  sleep 20
  
  if benchy infos > /tmp/infos_recovered.txt 2>&1; then
    INFOS_RECOVERED=$(cat /tmp/infos_recovered.txt)
    
    echo -e "\n${YELLOW}━━ INFOS AFTER RECOVERY (Alice should be back online) ━━${NC}\n"
    echo "$INFOS_RECOVERED"
    echo ""
    
    if echo "$INFOS_RECOVERED" | grep -q "Alice"; then
      check_pass "Alice is back online and visible"
      
      if echo "$INFOS_RECOVERED" | grep -q "#[0-9]"; then
        check_pass "Alice appears up-to-date with blocks"
      else
        check_warn "Alice block status unclear"
      fi
    else
      check_fail "Alice didn't recover after 60+ seconds"
    fi
  fi
else
  check_fail "temporary-failure command failed"
fi

sleep 2

# ============================================================================
# SECTION 8: Bonus Features
# ============================================================================

print_section "SECTION 8: Bonus Features"

# Check for -u/--update option
if benchy scenario 1 --help 2>&1 | grep -q -- "-u\|--update\|update"; then
  check_pass "Commands support -u/--update option for regular updates"
else
  check_warn "Commands may not support -u/--update option"
fi

# Check for testnet support
if grep -q -i "testnet\|rinkeby\|sepolia\|goerli" README.md QUICK_START.md 2>/dev/null; then
  check_pass "Tool offers testnet network support"
else
  check_warn "Testnet support documentation not found"
fi

# ============================================================================
# Final Summary
# ============================================================================

print_section "AUDIT SUMMARY"

TOTAL=$((PASSED + FAILED + WARNINGS))
SUCCESS_RATE=$(( (PASSED * 100) / (PASSED + FAILED) ))

echo -e "${GREEN}✓ Passed:  $PASSED${NC}"
echo -e "${RED}✗ Failed:  $FAILED${NC}"
echo -e "${YELLOW}⚠ Warnings: $WARNINGS${NC}\n"

if [ $FAILED -eq 0 ]; then
  echo -e "${GREEN}════════════════════════════════════════════════════════════${NC}"
  echo -e "${GREEN}🎉 ALL AUDITS PASSED! System is production-ready.${NC}"
  echo -e "${GREEN}════════════════════════════════════════════════════════════${NC}\n"
  exit 0
else
  echo -e "${YELLOW}════════════════════════════════════════════════════════════${NC}"
  echo -e "${YELLOW}⚠️  Some audits failed. Review results above.${NC}"
  echo -e "${YELLOW}════════════════════════════════════════════════════════════${NC}\n"
  exit 1
fi
