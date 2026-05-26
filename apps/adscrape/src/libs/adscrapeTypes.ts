import { Page } from "playwright";
import { BasicConsoleVisualizer } from "../logging/BasicConsoleVisualizer";
import z from "zod";
import { NonEmptyXhrAdMetadata } from "../parsers/novinky/NovinkySchemas";



export interface AdDiscoveryApproach {
    scan(website: string, page: Page, visualHelper?: BasicConsoleVisualizer): Promise<AdSource[]>;
}




export interface AdParser {
    website: string;
    parseRequests(requests: PageRequest[]): Promise<RequestData[]> | RequestData[];
}

export interface NovinkyAdParser {
    (advertisement: NonEmptyXhrAdMetadata): RequestData | Promise<RequestData> | null;
}


/**
 * Information about a page request, used in an intermediate step while executing adscrape
 * @param infoType Differation of the AdSource origin.
 * @param website Address on which this request was taken (sender)
 * @param requestRl Endpoint domain of the request
 * @param responseContentType A content type of the respones such as text/html app/javascript
 * @param responseBody The full response payload stored as a buffer
 */
const PageRequestSchema = z.object({
  infoType: z.literal("request"),
  website: z.string().nullable(),
  requestUrl: z.string().nullable(),
  responseContentType: z.string().nullable(),
  responseBody: z.preprocess((string) => {
    if (!string) return null;

    if (typeof string == "string"){
      return Buffer.from(string, 'utf-8');
    }
    return string;
  }, z.instanceof(Buffer).nullable())
})

export type PageRequest = z.infer<typeof PageRequestSchema>;

/**
 * @param infoType Differation of the AdSource origin.
 * @param website Address on which this iframe was taken
 * @param trackUrl of the advertisement of this iframe
 */
const IframeDataSchema = z.object({
  infoType: z.literal("iframe"),
  website: z.string().nullable(),
  trackUrl: z.string().nullable(),
});

export type IframeData = z.infer<typeof IframeDataSchema>;

export const AdSourceSchema = z.discriminatedUnion("infoType", [
  PageRequestSchema,
  IframeDataSchema,
]);

export type AdSource = z.infer<typeof AdSourceSchema>;

/**
 * 
 * @param adImageUrl In case the advertisememnt image URL is exposed and parsed during request parsing (Not used for actual theme discernment
 * as it is rather unhelpful)
 */
export interface RequestData {
    trackUrl: string | null;
    adImageUrl : string | null;
    description: string | null;
    dsp: string | null;
    type: string | null;
}
