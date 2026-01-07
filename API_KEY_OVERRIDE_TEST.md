# API Key Override - Test Results

## ✅ API Key Override is Working Correctly

The endpoint **always overrides** the `apiKey` from the request body with the server's configured `FIBER_API_KEY` environment variable, regardless of what value is provided.

---

## Test Results

### ✅ Test 1: `apiKey: null`
**Request:**
```json
{
  "apiKey": null,
  "searchParams": {
    "nameLike": {
      "anyOf": ["test"]
    }
  },
  "pageSize": 1
}
```
**Result:** ✅ **SUCCESS** - Works perfectly, API key overridden

---

### ✅ Test 2: Missing `apiKey` field
**Request:**
```json
{
  "searchParams": {
    "nameLike": {
      "anyOf": ["test2"]
    }
  },
  "pageSize": 1
}
```
**Result:** ✅ **SUCCESS** - Works perfectly, API key overridden

---

### ✅ Test 3: `apiKey: ""` (empty string)
**Request:**
```json
{
  "apiKey": "",
  "searchParams": {
    "nameLike": {
      "anyOf": ["test2"]
    }
  },
  "pageSize": 1
}
```
**Result:** ✅ **SUCCESS** - Works perfectly, API key overridden

---

### ✅ Test 4: `apiKey: "dummy-value"`
**Request:**
```json
{
  "apiKey": "dummy-key-123",
  "searchParams": {
    "nameLike": {
      "anyOf": ["hash-test"]
    }
  },
  "pageSize": 1
}
```
**Result:** ✅ **SUCCESS** - Works perfectly, API key overridden

---

## Hash Consistency Test

**Verified:** All requests with the same `searchParams` but different `apiKey` values (null, missing, empty, or any value) generate the **same cache hash** and use the same cached response.

This confirms that:
1. ✅ `apiKey` is correctly excluded from cache hash calculation
2. ✅ Cache works consistently regardless of `apiKey` value in request
3. ✅ API key override happens before the API call

---

## How It Works

### 1. Request Processing Flow

```
User Request (any apiKey value)
    ↓
Controller: generateRequestHash()
    ↓ (excludes apiKey from hash)
Cache Check (by hash)
    ↓
Service: searchFiberCompanySearch()
    ↓ (overrides apiKey with FIBER_API_KEY)
Fiber.ai API Call
    ↓
Response + Cache Save
```

### 2. Code Implementation

**Controller (`fiberController.ts`):**
```typescript
const generateRequestHash = (requestPayload: any): string => {
  const payloadForHash = { ...requestPayload };
  delete payloadForHash.apiKey;  // ✅ Excludes apiKey from hash
  delete payloadForHash.realData;
  // ... generates hash
};
```

**Service (`fiberService.ts`):**
```typescript
const requestBody: FiberApiRequest = {
  ...requestPayload,
  apiKey: apiKey, // ✅ Always overrides with env variable
};
```

---

## Summary

✅ **API Key Override:** Working correctly  
✅ **Null Handling:** Works with `apiKey: null`  
✅ **Missing Field:** Works without `apiKey` field  
✅ **Empty String:** Works with `apiKey: ""`  
✅ **Any Value:** Works with any `apiKey` value (all overridden)  
✅ **Cache Consistency:** Same hash generated regardless of `apiKey` value  

---

## Recommendation

**You can safely:**
- Omit the `apiKey` field entirely
- Pass `apiKey: null`
- Pass `apiKey: ""`
- Pass any dummy value

**All will work the same way** - the server's configured `FIBER_API_KEY` will always be used.

---

## Example Requests (All Equivalent)

```bash
# With null
curl -X POST http://localhost:3000/api/fiber/company-search \
  -H "Content-Type: application/json" \
  -d '{"apiKey":null,"searchParams":{"nameLike":{"anyOf":["hex"]}},"pageSize":2}'

# Without apiKey field
curl -X POST http://localhost:3000/api/fiber/company-search \
  -H "Content-Type: application/json" \
  -d '{"searchParams":{"nameLike":{"anyOf":["hex"]}},"pageSize":2}'

# With empty string
curl -X POST http://localhost:3000/api/fiber/company-search \
  -H "Content-Type: application/json" \
  -d '{"apiKey":"","searchParams":{"nameLike":{"anyOf":["hex"]}},"pageSize":2}'

# With any value (all work the same)
curl -X POST http://localhost:3000/api/fiber/company-search \
  -H "Content-Type: application/json" \
  -d '{"apiKey":"dummy","searchParams":{"nameLike":{"anyOf":["hex"]}},"pageSize":2}'
```

**All of the above requests are equivalent and will use the server's configured API key.**

