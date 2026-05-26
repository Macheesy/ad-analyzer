import z from "zod";

export const jsonAdSchema = z.object({
    ads: z.array(z.object({
        adType: z.string().optional(),
        clickUrl: z.string().optional(),
        adUrl: z.string().optional(),
        adImageUrl: z.string().optional(),
        description: z.string().optional()
    }))
})

export const xhrAdMetadataSchema = z.discriminatedUnion("type", [
    z.object({
        type: z.literal("empty"),
        dsp: z.string().optional()
    }),

    z.object({
        type: z.enum([
            "json",
            "json_url",
            "iframe",
            "iframe_url",
            "native",
            "code"
        ]),
        dsp: z.string().optional(),
        data: z.string()
    })
]);

export const xhrResponseSchema = z.object({
    ads: z.array(xhrAdMetadataSchema).optional().default([])
})

export type xhrAdMetadata = z.infer<typeof xhrAdMetadataSchema>;

export type NonEmptyXhrAdMetadata = Exclude<
    xhrAdMetadata,
    { type: "empty" }
>;