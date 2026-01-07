import request from "supertest";
import express from "express";
// jest.mock("../controllers/auctions/dynadotScrapingBeeApiController", () => ({
//   getDynadotBidHistoryViaScrapingBee: (req: any, res: any) => res.status(200).json({ ok: true }),
// }));
// jest.mock("../controllers/auctions/godaddyScrapingBeeApiController", () => ({
//   getGodaddyBidHistoryViaScrapingBee: (req: any, res: any) => res.status(200).json({ ok: true }),
// }));
// jest.mock("../controllers/auctions/namecheapApiController", () => ({
//   getNamecheapScrapingBeeController: (req: any, res: any) => res.status(200).json({ ok: true }),
// }));
// jest.mock("../controllers/auctions/dropcatchScrapingBeeController", () => ({
//   getDropcatchScrapingBeeController: (req: any, res: any) => res.status(200).json({ ok: true }),
// }));
// jest.mock("../controllers/auctions/snapnamesScrapingbeeController", () => ({
//   scrapeSnapnamesViaScrapingBee: (req: any, res: any) => res.status(200).json({ ok: true }),
// }));
import router from "./domainsRouter";

const app = express();
app.use(express.json());
app.use("/", router);

describe("domainsRouter", () => {
  const shouldNot404 = (res: request.Response) => {
    if (res.status === 404) throw new Error("Route is missing (returned 404).");
  };

  it("POST /auctions/dynadot/bid-history should return 200", async () => {
    const res = await request(app).post("/auctions/dynadot/bid-history").send({ domain:"dooplan.com" });
    shouldNot404(res);
    expect(res.statusCode).toBe(200);
  });

  it("POST /auctions/godaddy/bid-history should return 200", async () => {
    const res = await request(app).post("/auctions/godaddy/bid-history").send({domain:"bq8.com", auctionId:"664958471" });
    shouldNot404(res);
    expect(res.statusCode).toBe(200);
  });

  it("POST /auctions/namecheap/bid-history should return 200", async () => {
    const res = await request(app).post("/auctions/namecheap/bid-history").send({ domain: "magpress.com" });
    shouldNot404(res);
    expect(res.statusCode).toBe(200);
  });

  it("POST /auctions/dropcatch/bid-history should return 200", async () => {
    const res = await request(app).post("/auctions/dropcatch/bid-history").send({ domain:"CosMix.com" });
    shouldNot404(res);
    expect(res.statusCode).toBe(200);
  });

  it("POST /snapnames/scrapingbee/scrape should return 200", async () => {
    const res = await request(app).post("/snapnames/scrapingbee/scrape").send({ domainName: "jeeva.com"});
    shouldNot404(res);
    expect(res.statusCode).toBe(200);
  });
  
  // Uncomment if you want to test /sav/scrape
  // it("POST /sav/scrape should return 200", async () => {
  //   const res = await request(app).post("/sav/scrape").send({ test: true });
  //   shouldNot404(res);
  //   expect(res.statusCode).toBe(200);
  // });
});