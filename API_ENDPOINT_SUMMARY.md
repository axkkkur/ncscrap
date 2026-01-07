# Fiber Company Search API Endpoint - Summary

## Endpoint Details

**URL:** `POST /api/fiber/company-search`  
**Base URL:** `http://localhost:3000` (or your server URL)  
**Full Path:** `http://localhost:3000/api/fiber/company-search`

---

## Main cURL Request (Ready to Share)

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

**Important Notes:**
- The `apiKey` in the request body will be **automatically overridden** with the server's configured `FIBER_API_KEY` environment variable
- The endpoint uses smart caching based on request payload hash
- Cache expires after `FIBER_CACHE_DAYS` (default: 7 days)
- Use `"realData": true` in the request body to bypass cache

---

## Request Body Structure

```json
{
  "apiKey": "string (ignored, will be overridden)",
  "searchParams": {
    "nameLike": {
      "anyOf": ["string", "array", "of", "names"]
    }
    // ... other Fiber.ai search parameters
  },
  "pageSize": 2,
  "cursor": null,
  "companyExclusionListIDs": [],
  "realData": false
}
```

---

## Response Structure

### Success (Cached)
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

### Success (Fresh API Call)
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

---

## Quick Test Commands

### 1. Basic Request
```bash
curl -X POST http://localhost:3000/api/fiber/company-search \
  -H "Content-Type: application/json" \
  -d '{"apiKey":"sk_live_Oynwj-kgByVpVwU_","searchParams":{"nameLike":{"anyOf":["hex"]}},"pageSize":2}'
```

### 2. With Cache Bypass
```bash
curl -X POST http://localhost:3000/api/fiber/company-search \
  -H "Content-Type: application/json" \
  -d '{"apiKey":"sk_live_Oynwj-kgByVpVwU_","searchParams":{"nameLike":{"anyOf":["hex"]}},"pageSize":2,"realData":true}'
```

---

## Integration Examples

### JavaScript/Node.js
```javascript
const axios = require('axios');

const response = await axios.post('http://localhost:3000/api/fiber/company-search', {
  apiKey: 'sk_live_Oynwj-kgByVpVwU_', // Will be overridden
  searchParams: {
    nameLike: {
      anyOf: ['hex']
    }
  },
  pageSize: 2
});

console.log(response.data);
```

### Python
```python
import requests

response = requests.post(
    'http://localhost:3000/api/fiber/company-search',
    json={
        'apiKey': 'sk_live_Oynwj-kgByVpVwU_',  # Will be overridden
        'searchParams': {
            'nameLike': {
                'anyOf': ['hex']
            }
        },
        'pageSize': 2
    }
)

print(response.json())
```

### PHP
```php
<?php
$ch = curl_init('http://localhost:3000/api/fiber/company-search');
curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
curl_setopt($ch, CURLOPT_POST, true);
curl_setopt($ch, CURLOPT_HTTPHEADER, ['Content-Type: application/json']);
curl_setopt($ch, CURLOPT_POSTFIELDS, json_encode([
    'apiKey' => 'sk_live_Oynwj-kgByVpVwU_', // Will be overridden
    'searchParams' => [
        'nameLike' => [
            'anyOf' => ['hex']
        ]
    ],
    'pageSize' => 2
]));

$response = curl_exec($ch);
curl_close($ch);
echo $response;
?>
```

---

## Features

✅ **Automatic API Key Override** - Server uses configured `FIBER_API_KEY`  
✅ **Smart Caching** - Responses cached based on request payload hash  
✅ **Cache Expiry** - Configurable via `FIBER_CACHE_DAYS` environment variable  
✅ **Cache Bypass** - Use `realData: true` to force fresh API calls  
✅ **Full Payload Support** - Accepts all Fiber.ai API parameters  
✅ **Consistent Pattern** - Follows same caching logic as `/api/fiber/search`

---

## Environment Variables

Required in `.env` file:
```env
FIBER_API_KEY=sk_live_your_actual_api_key_here
FIBER_CACHE_DAYS=7
PORT=3000
```

---

## Files Created

- `src/service/fiber/fiberService.ts` - Added `searchFiberCompanySearch()` function
- `src/models/FiberCompanySearch.ts` - New model for caching company-search requests
- `src/controllers/fiberController.ts` - Added `companySearch()` controller
- `src/routes/fiberRouter.ts` - Added `/company-search` route

---

## Testing

Run the test scripts:
- **Bash:** `bash test-fiber-company-search.sh`
- **PowerShell:** `.\test-fiber-company-search.ps1`

Or use the curl requests directly from `FIBER_COMPANY_SEARCH_CURL.txt`

