import { z } from "zod";

export const pricingTiers = z.array(z.object({ quantity: z.number().int().positive(), price: z.number().finite().nonnegative() }).strict())
  .max(30).refine(tiers => new Set(tiers.map(tier => tier.quantity)).size === tiers.length, "Use each minimum quantity once.").default([]);
export const variants = z.array(z.object({ sku: z.string().trim().min(1).max(120), color: z.string().trim().max(80).optional(), size: z.string().trim().max(80).optional() }).strict()).max(40).default([]);

export const itemTypes = ["Physical product", "Customization service", "Product-service offering"] as const;
export const offeringTextFields = [
  ["garmentType", "Garment type"], ["customizationMethod", "Customization method"],
  ["artworkRequirements", "Logo and artwork requirements"], ["designPlacement", "Design placement"],
  ["customizationSize", "Customization size"], ["samplingRequirements", "Sampling requirements"],
  ["pricingBasis", "Pricing basis"], ["processingRequirements", "Processing requirements"], ["dispatchInfo", "Dispatch information"],
] as const;
