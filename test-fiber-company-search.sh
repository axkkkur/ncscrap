#!/bin/bash

# Test script for Fiber Company Search endpoint
# Make sure the server is running on port 3000 (or update the URL below)

BASE_URL="http://localhost:3000/api/fiber"

echo "=========================================="
echo "Testing Fiber Company Search Endpoint"
echo "=========================================="
echo ""

# Test 1: Basic company search with nameLike
echo "Test 1: Basic company search with nameLike"
echo "-------------------------------------------"
curl --location "${BASE_URL}/company-search" \
--header 'Content-Type: application/json' \
--data '{
    "apiKey": "sk_live_Oynwj-kgByVpVwU_",
    "searchParams": {
      "nameLike": {
        "anyOf": ["hex"]
      }
    },
    "pageSize": 2
}'
echo ""
echo ""

# Test 2: Company search with realData flag (bypass cache)
echo "Test 2: Company search with realData=true (bypass cache)"
echo "-------------------------------------------"
curl --location "${BASE_URL}/company-search" \
--header 'Content-Type: application/json' \
--data '{
    "apiKey": "sk_live_Oynwj-kgByVpVwU_",
    "searchParams": {
      "nameLike": {
        "anyOf": ["hex"]
      }
    },
    "pageSize": 2,
    "realData": true
}'
echo ""
echo ""

# Test 3: Company search with different search params
echo "Test 3: Company search with different search params"
echo "-------------------------------------------"
curl --location "${BASE_URL}/company-search" \
--header 'Content-Type: application/json' \
--data '{
    "apiKey": "sk_live_Oynwj-kgByVpVwU_",
    "searchParams": {
      "nameLike": {
        "anyOf": ["particle"]
      }
    },
    "pageSize": 5
}'
echo ""
echo ""

# Test 4: Test cache - same request should return cached data
echo "Test 4: Same request (should return cached data)"
echo "-------------------------------------------"
curl --location "${BASE_URL}/company-search" \
--header 'Content-Type: application/json' \
--data '{
    "apiKey": "sk_live_Oynwj-kgByVpVwU_",
    "searchParams": {
      "nameLike": {
        "anyOf": ["hex"]
      }
    },
    "pageSize": 2
}'
echo ""
echo ""

echo "=========================================="
echo "Testing Complete"
echo "=========================================="

