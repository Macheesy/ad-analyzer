import {z} from 'zod';

export const v3ResponseTagSchema = z.object({
    nobid: z.boolean(),
    ads: z.array(z
        .object({
            rtb: z.object({
                banner: z.object({
                    content: z.string(),
                }),
            }),
        })
        .optional()),
});

export const v3ResponseBodySchema = z.object({
    tags: z.array(v3ResponseTagSchema),
});

export type v3ResponseTag = z.infer<typeof v3ResponseTagSchema>;

export const NativeAssetSchema = z.object({
    data: z
        .object({
            label: z.string().optional(),
            value: z.string().optional(),
        })
        .optional(),

    title: z
        .object({
            text: z.string().optional(),
        })
        .optional(),

    img: z
        .object({
            url: z.string().optional(),
        })
        .optional(),
});

export const AdDataSchema = z.object({
    native: z
        .object({
            link: z
                .object({
                    url: z.string().optional(),
                })
                .optional(),
            assets: z.array(NativeAssetSchema).optional().default([]),
        })
        .optional(),
});

export const AuctionSchema = z.object({
    placements: z
        .array(
            z.object({
                items: z
                    .array(
                        z.object({
                            url: z.string().optional(),
                            imageUrl: z.string().optional(),
                            title: z.string().optional(),
                            description: z.string().optional()
                        }),
                    )
                    .optional()
                    .default([]),
            }),
        )
        .optional()
        .default([]),
});