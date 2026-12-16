#!/bin/bash
# Repeat-run test: same frozen method and labels, results saved as <case>-r2.
cd "$(dirname "$0")/pipeline"
export SUBQ_API_KEY=${SUBQ_API_KEY:-proxy-injected}
try() { for n in 1 2 3; do "$@" && return 0; echo "retry $n: $*"; sleep 20; done; return 1; }
one() {
  c=$1; e=$2
  try python3 run_case.py --effort=$e $c $c-r2 && try python3 challenge.py $c-r2 $c
  try python3 baseline.py $c baseline-$c-r2
}
one k3-sbold low > ../data/r2-k3.log 2>&1 &
one uniswap-v4 high > ../data/r2-uni.log 2>&1 &
one morpho-blue low > ../data/r2-morpho.log 2>&1 &
one permit2 low > ../data/r2-permit2.log 2>&1 &
one liquity-v2 low > ../data/r2-liquity.log 2>&1 &
wait
grep -hE "retry|rror|429|402|credit" ../data/r2-*.log | sort | uniq -c | head
