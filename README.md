# Social Media Profile Link API

## Description

This project is a Node.js application that uses Express to provide an API for retrieving and sanitizing social media profile links. It includes features such as request logging, error handling, and environment variable configuration checks.

## Features

- Retrieve social media profile links using Puppeteer.
- Sanitize URLs to ensure only profile links are returned.
- Validate incoming requests using Joi.
- Log requests and responses for debugging and monitoring.
- Check for required environment variables on startup.

## Prerequisites

- Node.js (version 14 or later)
- npm (Node Package Manager)
- Git
- GitHub CLI (`gh`)

## Installation

1. **Clone the repository:**

   ```bash
   git clone https://github.com/namekart-rohit/automated-socials.git
   cd automated-socials
   ```

2. **Install dependencies:**

   ```bash
   npm install
   ```

3. **Set up environment variables:**

   Copy `.env.example` to `.env` and fill in the required environment variables.

   ```bash
   cp .env.example .env
   ```

## Usage

1. **Start the application in production mode:**

   ```bash
   npm run start
   ```

   This command builds and runs the application in production mode. The server will start on the port specified in your `.env` file.

2. **Start the application in development mode:**

   ```bash
   npm run dev
   ```

   This command runs the application with development settings, typically with hot-reloading enabled.

3. **Build the application:**

   ```bash
   npm run build
   ```

   This command compiles the application for production without starting the server.

4. **API Endpoints:**

   - **POST** `/api/socials`: Retrieve sanitized social media profile links.
     - **Request Body:**
       ```json
       {
         "query": "https://www.example.com"
       }
       ```

   - **POST** `/api/socials/webhook`: Efficient endpoint for retrieving social media profile data.
     - **Request Body:**
       ```json
       {
         "url": "https://www.example.com"
       }
       ```
     - **Response:**
       ```json
       {
         "url": "https://www.example.com",
         "socials": {
           "linkedin": {
             "profileUrl": "https://www.linkedin.com/company/example",
             "followers": 5000,
             "employees": "1K-5K"
           },
           "facebook": {
             "profileUrl": "https://www.facebook.com/example",
             "likes": 10000,
             "followers": 9500
           },
           "instagram": {
             "profileUrl": "https://www.instagram.com/example",
             "followers": 8000,
             "followings": 500,
             "posts": 350
           },
           "x": {
             "profileUrl": "https://twitter.com/example",
             "followings": 1200,
             "followers": 15000
           }
         },
         "fetchMethod": {
           "linkedin": "website",
           "facebook": "website",
           "instagram": "direct",
           "x": "website"
         },
         "executionTime": 3500
       }
       ```
     - **Features:**
       - Optimized for speed and reliability
       - Attempts website scraping first for accurate results
       - Falls back to direct social media lookups for any missing platforms
       - Includes execution time and fetch method details

## Logging

The application logs all incoming requests and outgoing responses. Logs are stored in the directory specified by the `LOG_DIR` environment variable.

## Environment Variables

Ensure the following environment variables are set in your `.env` file:

- `NODE_ENV`: The environment in which the application is running (e.g., `development`, `production`).
- `PORT`: The port on which the server will run.
- `CORS_URL`: The URL allowed for CORS.
- `LOG_DIR`: The directory where logs will be stored.

## Deployment

To deploy this application, ensure all environment variables are set and the application is built for production.

## Contributing

Contributions are welcome! Please open an issue or submit a pull request for any changes.

## License

This project is licensed under the MIT License.

## NameJet Domain Scraper

This project includes a web scraper for NameJet domain data. The scraper allows you to filter and extract domain information from the NameJet marketplace.

### Using the API

#### Scrape NameJet Domains

```
POST /api/domains/namejet/scrape
```

Request Body:

```json
{
  "searchType": "contains",
  "tlds": ["com", "net", "org"],
  "listingTypes": ["availableSoon"],
  "maxPrice": 100
}
```

Available options:

- `searchType`: (string) One of "suggestion", "exact", "contains", "start", "end"
- `category`: (string) Category ID from NameJet
- `orderByDate`: (string) Order by date filter
- `tlds`: (array) List of TLDs to filter by (e.g., ["com", "net", "org"])
- `sourceTypes`: (array) List of source types ["expiring", "privateSeller"]
- `listingTypes`: (array) List of listing types ["buyItNow", "inAuction", "availableSoon"]
- `exclusions`: (array) List of exclusions ["noHyphens", "noNumbers", "noIDNs", "noAlpha"]
- `maxPrice`: (number) Maximum price
- `maxCharacters`: (number) Maximum number of characters
- `maxWords`: (number) Maximum number of words



## API Routes

### Domain Scrapers

#### NameJet Scraper

```
POST /api/domains/namejet/scrape
```

Scrapes domains from NameJet auctions based on provided filters.

#### Sav.com Scraper

```
POST /api/domains/sav/scrape
```

Scrapes domains from Sav.com auctions based on provided filters.

#### NameBio Scraper

```
POST /api/domains/namebio/scrape
```

Scrapes domain sale history from NameBio blog posts based on provided date.

Request Body:

```json
{
  "date": "may-18th-2025"
}
```

Available options:

- `date`: (string) Date string in format like "may-18th-2025" for specific blog post dates



Example request:

```json
{
  "domainNameSearch": "crypto",
  "type": "pending_delete",
  "tlds": ["com", "io", "org"],
  "endingBefore": "1747371600",
  "currentBidMin": 50,
  "currentBidMax": 500,
  "biddersMin": 2,
  "page": 1
}
```

Example response:

```json
{
  "success": true,
  "count": 25,
  "data": [
    {
      "domainName": "cryptoassets.org",
      "currentBid": "$216.00",
      "bidders": 4,
      "bids": 12,
      "timeLeft": "2D 5H",
      "type": "Dropped"
    },
    // More domain objects...
  ]
}
```
