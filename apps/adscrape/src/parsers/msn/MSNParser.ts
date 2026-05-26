/**
 * Author: Matěj Pěta
 * Brief: class that handles parsing advertisments from MSN.com into advertisements by inspecting the v3 and auction requests
 */

import { AdParser, PageRequest, RequestData } from "../../libs/adscrapeTypes";
import { getRequestsByUrl } from "../parserUtils";
import { v3ResponseBodySchema, v3ResponseTag, AdDataSchema, AuctionSchema } from "./MSNSchemas";



export class MSNParser implements AdParser {
    website = "https://www.msn.com/";
    pageRequests: PageRequest[] = [];

    /**
     * Parses requests send out on this website, into RequestData
     * The approach for for extracting RequestData for MSN.com is as follows:
     *  MSN offers the premium ad spot at the top of the page via RTB display exchange to https://ib.msn.com/ut/v3
     *  Every other Ad in the feed is subsequently fetched by sending requests to https://srtb.msn.com/auction, returning ads offered by Microsoft Advertising
     * @param {PageRequest[]} requests An array of pageRequest containing mainly the request response body and the url
     * @returns {RequestData[]} A promise of an array of RequestData
     */
    public parseRequests(
        requests: PageRequest[],
    ): RequestData[] {
        console.log("Parsing requests for website:", this.website);

        // Filter requests for the specific website
        this.pageRequests = requests.filter((request) =>
            request.website?.includes(this.website),
        );
        console.log(
            "Total requests captured for website:",
            this.pageRequests.length,
        );

        const requestData: RequestData[] = [];

        try {
            requestData.push(this.extractPremiumAd());
        } catch (e) {
            if (e instanceof Error) {
                console.warn(e.message);
            }
        }

        requestData.push(...(this.extractFeedAds()));

        return requestData;
    }

    /**
     * Extracts the advertisement promoted on the top of the page
     * @returns {RequestData} An advertisment of the premium RTB location
     */
    private extractPremiumAd(): RequestData {
        //  Grab the v3 requests
        const reqs: PageRequest[] = getRequestsByUrl(
            "https://ib.msn.com/ut/v3",
            this.pageRequests,
            "application/json",
        );

        // There's multiple of them, only 1 tag across the v3 requests has interesting values though, can be differentiated by "nobid" attribute
        // The json can be found in ad-types-docus/msn/v3.json

        // each v3 has multiple tags
        const tags: v3ResponseTag[] = reqs.flatMap((req) => {
                const bodyString = req.responseBody?.toString();
                if (!bodyString) return [];

                let parsedJson: unknown;
                try {
                    parsedJson = JSON.parse(bodyString);
                } catch (e) {
                    console.warn("Failed to parse response body as JSON:",e,req.requestUrl,);
                    console.warn("Response body:", bodyString);
                    return [];
                }

                const result = v3ResponseBodySchema.safeParse(parsedJson);

                if(!result.success) {
                    console.warn("Response body ov v3 response failed zod validation");
                    console.warn(result.error);
                    console.warn("Parsed body:",parsedJson);
                    return [];
                }

                return result.data?.tags ?? [];
        });

        const bidTag = tags.find((tag) => tag.nobid == false);

        if (!bidTag) {
            throw new Error("Couldn't find the premium ad bidTag");
        }

        if (!bidTag.ads || !bidTag.ads[0]) {
            throw new Error(`Ads missing in the bidded tag`);
        }
        const reqData = this.parseV3ResponseContent(
            bidTag.ads[0].rtb.banner.content,
        );

        reqData.dsp = "AppNexus";
        reqData.type = "premium";

        return reqData;
    }

    private parseV3ResponseContent(content: string): RequestData {
        const reqData: RequestData = {
            trackUrl: null,
            adImageUrl: null,
            description: null,
            dsp: null,
            type: null,
        };

        try {
            // It's mostly provided by AppNexus
            // Attempt parsing its creative
            const adDataString = content.match(
                /adData.*?=.*?"({.*?native[^;]*})"/,
            );

            if (!adDataString) {
                // It might be a wrapper to google (it would have the googleTag.defineSlot attribute in the banner content)
                const googleTag = content.match(
                    /googletag\.defineSlot\(.*?["']([^'"]+)['"]/,
                );
                //Example of a google tag: /78792240,22569761985/Mobil_MSN_CZ_320x50_2
                if (googleTag && googleTag[1]) {
                    // search for the corresponding request
                    try {
                        reqData.trackUrl = this.parseGoogleCreative(
                            googleTag[1],
                        );
                    } catch (e) {
                        console.warn((e as Error).message);
                    }
                }
            } else if (adDataString && adDataString[1]) {
                // Parse the embedded data
                const contentEscaped = adDataString[1].replaceAll('\\"', '"');
                const adDataJson = AdDataSchema.parse(
                    JSON.parse(contentEscaped),
                );

                reqData.trackUrl = adDataJson.native?.link?.url ?? null;

                const assets = adDataJson.native?.assets ?? [];

                const descParts: string[] = [];
                for (const asset of assets) {
                    if (asset?.data?.label == "desc" && asset.data.value) {
                        descParts.push(asset?.data?.value);
                    }
                    if (asset?.title?.text) {
                        descParts.push(asset.title.text);
                    }
                    reqData.description = descParts.join(" ");
                    if (asset?.img) {
                        reqData.adImageUrl = asset?.img?.url ?? null;
                    }
                }
            }
        } catch (error) {
            console.warn(
                "Failed to extract AppNexus creative succesfuly from the premium slot",
                { cause: error },
            );
        }

        return reqData;
    }

    private parseGoogleCreative(googleTag: string): string | null {
        const tagMembers = googleTag.split("/");
        // Search by the lastTagMember which is included in the url of the request carrying the landing page.
        let lastTagMember: string | undefined;
        if (tagMembers[1]) {
            lastTagMember = tagMembers[1].split(",")[0];
        } else {
            throw new Error("Failed to parse google creative");
        }

        if (!lastTagMember) {
            throw new Error(`Couldn't access the related request`);
        }

        const googleReq: PageRequest | undefined = getRequestsByUrl(
            lastTagMember,
            this.pageRequests,
        )[0];

        if (!googleReq || !googleReq.responseBody) {
            throw new Error(`Related google request was invalid`);
        }

        const reqBodyString = googleReq.responseBody.toString();

        // Two common places where the ad may be included
        let finalUrlMatch = reqBodyString.match(/finalUrl[^:]+:[^"]["]([^"]*)/);

        if (!finalUrlMatch) {
            finalUrlMatch = reqBodyString.match(/adurl=([^"';]+)/);
        }

        if (finalUrlMatch) {
            return finalUrlMatch[1] ?? null;
        }
        return null;
    }

    private extractFeedAds(): RequestData[] {

        // Grab the auction requests
        const auctionReqs: PageRequest[] = getRequestsByUrl(
            "https://srtb.msn.com/auction",
            this.pageRequests,
            "application/json",
        );
        console.log("Found: %d auction requests", auctionReqs.length);

        const items = auctionReqs.flatMap(auctionReq => {
            if(auctionReq && auctionReq.responseBody){
                const auctionResponse = AuctionSchema.parse(JSON.parse(auctionReq.responseBody.toString()));

                return auctionResponse.placements.flatMap(placement => {
                    return placement.items;
                })
            } else {
                return [];
            }
        }); 

        console.log("Found %d items", items.length);

        const reqData: RequestData[] = items.map(item => {
            return {
                adImageUrl: item.imageUrl ?? null,
                trackUrl: item.url ?? null,
                description: [item?.title, item?.description]
                        .filter(Boolean)
                        .join(" ") || null,
                dsp: "AppNexus",
                type: "feed",
            }
        })

        return reqData;
    }
}
