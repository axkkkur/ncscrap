# Fiber Company Search API - Curl Requests

## Base URL
```
http://localhost:3000/api/fiber/company-search
```

For production, replace `localhost:3000` with your actual server URL.

---

## 1. Basic Company Search Request

This is the main request format. The `apiKey` in the request will be automatically overridden with the configured `FIBER_API_KEY` environment variable.

```bash
curl --location 'http://localhost:3000/api/fiber/company-search' \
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
```

**Note:** The `apiKey` field in the request body will be ignored and replaced with the server's configured API key.

---

## 2. Company Search with Cache Bypass

Use `realData: true` to force a fresh API call and bypass the cache:

```bash
curl --location 'http://localhost:3000/api/fiber/company-search' \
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
```

---

## 3. Company Search with Different Parameters

You can customize the search parameters as needed:

```bash
curl --location 'http://localhost:3000/api/fiber/company-search' \
--header 'Content-Type: application/json' \
--data '{
    "apiKey": "sk_live_Oynwj-kgByVpVwU_",
    "searchParams": {
      "nameLike": {
        "anyOf": ["particle", "iot"]
      }
    },
    "pageSize": 10,
    "cursor": null,
    "companyExclusionListIDs": []
}'
```

---

## 4. Testing Cache Behavior

Make the same request twice. The first call will fetch from the API, the second call (within cache expiry period) will return cached data:

**First Request (API Call):**
```bash
curl --location 'http://localhost:3000/api/fiber/company-search' \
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
```

**Second Request (Cached Response):**
```bash
curl --location 'http://localhost:3000/api/fiber/company-search' \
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
```

The second response should include `"cached": true` in the metadata.

---

## Response Format

### Success Response (Cached)
```json
{
  "success": true,
  "data": {
    "output": {
      "data": [...],
      "nextCursor": "..."
    },
    "chargeInfo": {
      "method": "charged-now",
      "creditsCharged": 2
    }
  },
  "metadata": {
    "cached": true,
    "lastUpdated": "2025-01-XX..."
  }
}
```

### Success Response (Fresh API Call)
```json
{
  "success": true,
  "data": {
    "output": {
      "data": [...],
      "nextCursor": "..."
    },
    "chargeInfo": {
      "method": "charged-now",
      "creditsCharged": 2
    }
  },
  "metadata": {
    "cached": false,
    "lastUpdated": "2025-01-XX..."
  }
}
```

### Error Response
```json
{
  "success": false,
  "error": "Error message here"
}
```

---

## Request Parameters

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `apiKey` | string | No* | Will be overridden by server's `FIBER_API_KEY` |
| `searchParams` | object | Yes | Search parameters for Fiber.ai API |
| `pageSize` | number | No | Number of results per page (default: 25) |
| `cursor` | string \| null | No | Pagination cursor |
| `companyExclusionListIDs` | string[] | No | List of company IDs to exclude |
| `realData` | boolean | No | If `true`, bypasses cache and fetches fresh data (default: `false`) |

\* The `apiKey` field is accepted but will always be replaced with the server's configured API key.

---

## Cache Behavior

- **Cache Key**: Generated from request payload (excluding `apiKey` and `realData`)
- **Cache Expiry**: Controlled by `FIBER_CACHE_DAYS` environment variable (default: 7 days)
- **Cache Storage**: MongoDB collection `fibercompanysearches`
- **Cache Invalidation**: Automatic after cache expiry period

---

## Environment Variables Required

Make sure these are set in your `.env` file:

```env
FIBER_API_KEY=sk_live_your_actual_api_key_here
FIBER_CACHE_DAYS=7
PORT=3000
```

---

## Example: Using in Other Projects

### JavaScript/TypeScript (fetch)
```javascript
const response = await fetch('http://localhost:3000/api/fiber/company-search', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
  },
  body: JSON.stringify({
    apiKey: 'sk_live_Oynwj-kgByVpVwU_', // Will be overridden
    searchParams: {
      nameLike: {
        anyOf: ['hex']
      }
    },
    pageSize: 2
  })
});

const data = await response.json();
console.log(data);
```

### Python (requests)
```python
import requests

url = 'http://localhost:3000/api/fiber/company-search'
payload = {
    'apiKey': 'sk_live_Oynwj-kgByVpVwU_',  # Will be overridden
    'searchParams': {
        'nameLike': {
            'anyOf': ['hex']
        }
    },
    'pageSize': 2
}

response = requests.post(url, json=payload)
data = response.json()
print(data)
```

### cURL (One-liner)
```bash
curl -X POST http://localhost:3000/api/fiber/company-search \
  -H "Content-Type: application/json" \
  -d '{"apiKey":"sk_live_Oynwj-kgByVpVwU_","searchParams":{"nameLike":{"anyOf":["hex"]}},"pageSize":2}'
```

---

## Notes

1. The `apiKey` in the request body is **always overridden** with the server's configured `FIBER_API_KEY`
2. Cache is based on the request payload hash (excluding `apiKey` and `realData`)
3. Same search parameters will return cached results if within the cache expiry period
4. Use `realData: true` to force fresh API calls
5. The endpoint follows the same caching pattern as `/api/fiber/search`

