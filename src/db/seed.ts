import { count } from 'drizzle-orm';
import { db } from './index.ts';
import {
  banners,
  categories,
  offers,
  products,
  reviews,
  sellers,
  users,
} from './schema.ts';

let seedPromise: Promise<void> | null = null;

const HERO_IMG = '/src/assets/images/muscle_mafia_hero_banner_1795886735924.jpg';
const WHEY_IMG = '/src/assets/images/product_whey_protein_1795886735928.jpg';
const GAINER_IMG = '/src/assets/images/product_mass_gainer_1795886737415.jpg';
const CREATINE_IMG = '/src/assets/images/product_creatine_1795886738594.jpg';
const PREWORKOUT_IMG = '/src/assets/images/product_preworkout_1795886739226.jpg';
const BCAA_GEAR_IMG = '/src/assets/images/product_bcaa_accessories_1795886740819.jpg';
const AI_MASSTECH_IMG = '/src/assets/images/ai_muscletech_masstech_1795936400835.jpg';
const AI_SERIOUS_MASS_IMG = '/src/assets/images/ai_on_serious_mass_1795936402724.jpg';
const AI_GNC_GAINER_IMG = '/src/assets/images/ai_gnc_weight_gainer_1795936403043.jpg';
const AI_LEVRONE_MASS_IMG = '/src/assets/images/ai_levrone_anabolic_mass_1795936405854.jpg';
const AI_MB_NITRO_WHEY_IMG = '/src/assets/images/ai_muscleblast_nitro_whey_1795936406856.jpg';
const AI_MB_CREATINE_IMG = '/src/assets/images/ai_muscleblast_creatine_1795936407586.jpg';

export async function ensureSeeded(): Promise<void> {
  if (seedPromise) {
    return seedPromise;
  }

  seedPromise = (async () => {
    try {
      const [{ value: categoryCount }] = await db.select({ value: count() }).from(categories);
      if (Number(categoryCount) > 0) {
        return;
      }

      // 1. Seed 8 required categories
      const insertedCategories = await db
        .insert(categories)
        .values([
          {
            name: 'Whey Protein',
            slug: 'whey-protein',
            description: 'Whey isolate, concentrate, and hydrolyzed protein powders with verified batch seals.',
            displayOrder: 1,
          },
          {
            name: 'Mass Gainers',
            slug: 'mass-gainers',
            description: 'High-calorie carbohydrate and protein blends for structured bulking nutrition.',
            displayOrder: 2,
          },
          {
            name: 'Creatine Monohydrate',
            slug: 'creatine-monohydrate',
            description: 'Micronized unflavoured and flavoured creatine monohydrate single-ingredient formulas.',
            displayOrder: 3,
          },
          {
            name: 'Pre-Workout',
            slug: 'pre-workout',
            description: 'Caffeine, citrulline, and beta-alanine training formulas with clear label disclosure.',
            displayOrder: 4,
          },
          {
            name: 'BCAA and EAA',
            slug: 'bcaa-and-eaa',
            description: 'Intra-workout branched-chain and essential amino acid hydration blends.',
            displayOrder: 5,
          },
          {
            name: 'Protein Bars',
            slug: 'protein-bars',
            description: 'Ready-to-eat high-protein bars with low added sugar for convenient daily intake.',
            displayOrder: 6,
          },
          {
            name: 'Vitamins and Minerals',
            slug: 'vitamins-and-minerals',
            description: 'Daily multivitamins, omega-3 fish oil, magnesium, and zinc micronutrient support.',
            displayOrder: 7,
          },
          {
            name: 'Gym Accessories',
            slug: 'gym-accessories',
            description: 'Insulated shakers, lifting belts, wrist wraps, and heavy-duty training gear.',
            displayOrder: 8,
          },
        ])
        .onConflictDoNothing()
        .returning();

      const catBySlug = new Map(insertedCategories.map((c) => [c.slug, c.id]));

      // 2. Seed sample seller accounts (Flagship Hyderabad + 2 Pan-India Verified + 1 Pending Review)
      const seedUsers = await db
        .insert(users)
        .values([
          {
            uid: 'seed-seller-flagship-hyd',
            email: 'flagship@musclemafia.in',
            fullName: 'Salar Rehman',
            phone: '63012 62601',
            role: 'seller',
          },
          {
            uid: 'seed-seller-blr-pro',
            email: 'ironvault.blr@musclemafia.in',
            fullName: 'Karthik Rao',
            phone: '98450 21490',
            role: 'seller',
          },
          {
            uid: 'seed-seller-mum-apex',
            email: 'deccan.nutrition@musclemafia.in',
            fullName: 'Rohan Deshmukh',
            phone: '98201 77412',
            role: 'seller',
          },
          {
            uid: 'seed-seller-pending-del',
            email: 'northstrength.del@musclemafia.in',
            fullName: 'Vikramjit Singh',
            phone: '98110 44908',
            role: 'seller',
          },
          {
            uid: 'seed-customer-reviewer',
            email: 'arjun.k@example.in',
            fullName: 'Arjun Kulkarni',
            phone: '90001 44512',
            role: 'customer',
          },
        ])
        .onConflictDoNothing()
        .returning();

      const userByUid = new Map(seedUsers.map((u) => [u.uid, u.id]));

      const insertedSellers = await db
        .insert(sellers)
        .values([
          {
            userId: userByUid.get('seed-seller-flagship-hyd')!,
            shopName: 'Muscle Mafia Flagship — Hyderabad',
            ownerName: 'Salar Rehman',
            businessDescription:
              'Official flagship hub in Natraj Nagar, Erragadda, Borabanda. Direct authorized stockist for Indian and imported sports nutrition.',
            address: 'Plot 14, Natraj Nagar, Erragadda, Borabanda',
            city: 'Hyderabad',
            state: 'Telangana',
            pincode: '500018',
            contactNumber: '63012 62601',
            gstNumber: '36AAACM8421R1Z5',
            fssaiLicense: '13624011000842',
            documentRef: 'SAMPLE-DOC-HYD-FLAGSHIP-2026',
            status: 'approved',
            adminNotes: 'Flagship Hyderabad store — verified sample seller profile.',
            commissionRate: 8,
          },
          {
            userId: userByUid.get('seed-seller-blr-pro')!,
            shopName: 'IronVault Supplements Bengaluru',
            ownerName: 'Karthik Rao',
            businessDescription:
              'Authorized Southern India retailer specializing in lab-tested isolate proteins and micronized creatine.',
            address: '100 Feet Road, Indiranagar',
            city: 'Bengaluru',
            state: 'Karnataka',
            pincode: '560038',
            contactNumber: '98450 21490',
            gstNumber: '29AABCI4920K1Z2',
            fssaiLicense: '11224334001920',
            documentRef: 'SAMPLE-DOC-BLR-IRONVAULT-2026',
            status: 'approved',
            adminNotes: 'Verified sample partner distributor.',
            commissionRate: 10,
          },
          {
            userId: userByUid.get('seed-seller-mum-apex')!,
            shopName: 'Deccan Core Nutrition Mumbai',
            ownerName: 'Rohan Deshmukh',
            businessDescription:
              'West-zone sports nutrition warehouse supplying sealed importer stock across Maharashtra and Pan-India.',
            address: 'Link Road, Andheri West',
            city: 'Mumbai',
            state: 'Maharashtra',
            pincode: '400053',
            contactNumber: '98201 77412',
            gstNumber: '27AAECD9012M1Z8',
            fssaiLicense: '11524006002418',
            documentRef: 'SAMPLE-DOC-MUM-DECCAN-2026',
            status: 'approved',
            adminNotes: 'Verified sample regional distributor.',
            commissionRate: 12,
          },
          {
            userId: userByUid.get('seed-seller-pending-del')!,
            shopName: 'Capital Barbell Nutrition (Sample Pending)',
            ownerName: 'Vikramjit Singh',
            businessDescription:
              'New North India supplement distributor awaiting FSSAI and GST verification by Admin.',
            address: 'Rajouri Garden Main Market',
            city: 'New Delhi',
            state: 'Delhi',
            pincode: '110027',
            contactNumber: '98110 44908',
            gstNumber: '07AABCC3310P1Z1',
            fssaiLicense: '13324001007721',
            documentRef: 'SAMPLE-PENDING-FSSAI-GST-2026',
            status: 'pending',
            adminNotes: 'Awaiting Admin review in Seller Verification Queue.',
            commissionRate: 10,
          },
        ])
        .onConflictDoNothing()
        .returning();

      const hydSellerId = insertedSellers[0].id;
      const blrSellerId = insertedSellers[1].id;
      const mumSellerId = insertedSellers[2].id;

      // 3. Seed realistic sample products across ALL 8 categories (clearly flagged isSampleListing: true)
      const insertedProducts = await db
        .insert(products)
        .values([
          {
            sellerId: hydSellerId,
            categoryId: catBySlug.get('whey-protein')!,
            name: 'Gold Standard 100% Whey Protein Isolate Blend',
            slug: 'gold-standard-100-whey-isolate-blend',
            brand: 'Optimum Nutrition',
            description:
              'Delivers 24g of whey protein per 30.4g serving with 5.5g naturally occurring BCAAs and minimal added sugar. Mix one rounded scoop with 200ml cold water or milk post-training. Check importer hologram seal on the neck band before opening.',
            mrp: 6899,
            discountPrice: 5799,
            flavorsJson: JSON.stringify(['Double Rich Chocolate', 'Vanilla Ice Cream', 'Extreme Milk Chocolate']),
            sizesJson: JSON.stringify(['907 g', '2 lb (907g)', '5 lb (2.27 kg)']),
            stock: 42,
            imageUrl: WHEY_IMG,
            batchNumber: 'ON-IND-2604A',
            expiryDate: '2028-04',
            manufacturer: 'Glanbia Performance Nutrition',
            distributor: 'Glanbia Performance Nutrition India Pvt. Ltd.',
            authenticityNote: 'Factory neck-seal + scratch-code verification via official importer portal. Sample listing.',
            isFeatured: true,
            isBestSeller: true,
            isTrending: true,
            isSampleListing: true,
            popularityScore: 98,
          },
          {
            sellerId: blrSellerId,
            categoryId: catBySlug.get('whey-protein')!,
            name: 'ISO-100 Hydrolyzed Whey Protein Isolate',
            slug: 'iso-100-hydrolyzed-whey-isolate',
            brand: 'Dymatize',
            description:
              'Provides 25g hydrolyzed whey protein isolate per serving with under 1g fat and less than 1g sugar. Fast-mixing formula suited for athletes tracking strict daily protein macros.',
            mrp: 8999,
            discountPrice: 7499,
            flavorsJson: JSON.stringify(['Gourmet Chocolate', 'Fruity Pebbles', 'Vanilla']),
            sizesJson: JSON.stringify(['1.3 lb', '3 lb', '5 lb (2.3 kg)']),
            stock: 19,
            imageUrl: WHEY_IMG,
            batchNumber: 'DYM-2602C9',
            expiryDate: '2028-02',
            manufacturer: 'Dymatize Enterprises LLC',
            distributor: 'Bright Commodities India (Authorized Importer)',
            authenticityNote: 'Authorized importer MRP sticker and scannable batch QR on lid. Sample listing.',
            isFeatured: true,
            isBestSeller: false,
            isTrending: true,
            isSampleListing: true,
            popularityScore: 91,
          },
          {
            sellerId: hydSellerId,
            categoryId: catBySlug.get('mass-gainers')!,
            name: 'Serious Mass High-Calorie Weight Gainer (3 kg)',
            slug: 'serious-mass-high-calorie-gainer',
            brand: 'Optimum Nutrition',
            description:
              'High-protein weight gain formula supplying 1,243 calories, 50g protein, and 254g carbohydrates per full serving with essential vitamins and minerals. Designed for structured daily calorie surplus nutrition.',
            mrp: 4699,
            discountPrice: 3799,
            flavorsJson: JSON.stringify(['Chocolate Flavour', 'Vanilla', 'Banana']),
            sizesJson: JSON.stringify(['3 kg (6.6 lb)', '5.44 kg (12 lb)']),
            stock: 30,
            imageUrl: AI_SERIOUS_MASS_IMG,
            batchNumber: 'ON-SM3K-2610',
            expiryDate: '2028-04',
            manufacturer: 'Glanbia Performance Nutrition',
            distributor: 'Glanbia Performance Nutrition India Pvt. Ltd.',
            authenticityNote: 'Gold tamper-evident neck seal and ON TRU SEAL QR authenticity sticker directly on the tub.',
            isFeatured: true,
            isBestSeller: true,
            isTrending: true,
            isSampleListing: false,
            popularityScore: 104,
          },
          {
            sellerId: hydSellerId,
            categoryId: catBySlug.get('mass-gainers')!,
            name: 'Mass-Tech Extreme 2000 Weight Gainer (3 kg)',
            slug: 'muscletech-mass-tech-extreme-2000-3kg',
            brand: 'MuscleTech',
            description:
              'High-calorie weight gainer formula delivering 30g protein, 1,073 kcal, and 1.5g creatine monohydrate per serving along with added vitamins and minerals. Mix with cold water or milk as part of a structured high-calorie meal plan.',
            mrp: 5999,
            discountPrice: 4499,
            flavorsJson: JSON.stringify(['Triple Chocolate Brownie', 'Vanilla Milkshake']),
            sizesJson: JSON.stringify(['3.00 kg (6.6 lb)']),
            stock: 24,
            imageUrl: AI_MASSTECH_IMG,
            batchNumber: 'MT-EX2000-2611',
            expiryDate: '2028-06',
            manufacturer: 'Iovate Health Sciences',
            distributor: 'Muscle Mafia Flagship — Hyderabad (Authorized Stockist)',
            authenticityNote: 'Factory-sealed 3.00 kg tub with MuscleTech holographic verification sticker on the front label.',
            isFeatured: true,
            isBestSeller: true,
            isTrending: true,
            isSampleListing: false,
            popularityScore: 105,
          },
          {
            sellerId: hydSellerId,
            categoryId: catBySlug.get('mass-gainers')!,
            name: 'Pro Performance Weight Gainer (3 kg)',
            slug: 'gnc-pro-performance-weight-gainer-3kg',
            brand: 'GNC Pro Performance',
            description:
              'Whey protein concentrate weight gainer powder with vitamins, minerals, and digestive enzymes. Prepared serving supplies up to 73g protein, 2,200 calories, and 440g carbohydrates to support high-calorie bulking diets.',
            mrp: 4499,
            discountPrice: 3299,
            flavorsJson: JSON.stringify(['Double Chocolate', 'Vanilla Ice Cream']),
            sizesJson: JSON.stringify(['3 kg (6.6 lb)']),
            stock: 22,
            imageUrl: AI_GNC_GAINER_IMG,
            batchNumber: 'GNC-WG3K-2609',
            expiryDate: '2028-05',
            manufacturer: 'Guardian Healthcare Services Pvt. Ltd.',
            distributor: 'Muscle Mafia Flagship — Hyderabad',
            authenticityNote: 'Red cap with official GNC holographic neck seal and printed lot code.',
            isFeatured: true,
            isBestSeller: true,
            isTrending: false,
            isSampleListing: false,
            popularityScore: 103,
          },
          {
            sellerId: hydSellerId,
            categoryId: catBySlug.get('mass-gainers')!,
            name: 'Black Line Anabolic Mass Gainer (3 kg)',
            slug: 'kevin-levrone-black-line-anabolic-mass-3kg',
            brand: 'Kevin Levrone Signature Series',
            description:
              'Black Line high-calorie mass gainer delivering 30% protein alongside complex carbohydrates, creatine monohydrate, taurine, D-aspartic acid (DAA), CaHMB, L-arginine, and fenugreek extract.',
            mrp: 5499,
            discountPrice: 4199,
            flavorsJson: JSON.stringify(['Chocolate Flavour', 'Chocolate Hazelnut']),
            sizesJson: JSON.stringify(['3 kg (6.6 lb)']),
            stock: 18,
            imageUrl: AI_LEVRONE_MASS_IMG,
            batchNumber: 'KL-AM3K-2611',
            expiryDate: '2028-03',
            manufacturer: 'Fitness Authority Sp. z o.o.',
            distributor: 'Authorized India Importer — Muscle Mafia Flagship Hyderabad',
            authenticityNote: 'Gold-capped sealed 3 kg tub with official importer label and batch code.',
            isFeatured: true,
            isBestSeller: false,
            isTrending: true,
            isSampleListing: false,
            popularityScore: 102,
          },
          {
            sellerId: hydSellerId,
            categoryId: catBySlug.get('whey-protein')!,
            name: 'Prime Nitro Whey Protein (2 kg)',
            slug: 'muscle-blast-prime-nitro-whey-2kg',
            brand: 'Muscle Blast',
            description:
              'Whey protein blend providing 24g protein, 3g creatine, 500mg ashwagandha, and 500mg tribulus terrestris per serving across 50 servings per 2 kg tub. Mix one scoop with 200-250ml cold water after training.',
            mrp: 5299,
            discountPrice: 3899,
            flavorsJson: JSON.stringify(['Belgian Chocolate', 'Rich Kulfi']),
            sizesJson: JSON.stringify(['2 kg (4.4 lb / 50 Servings)']),
            stock: 28,
            imageUrl: AI_MB_NITRO_WHEY_IMG,
            batchNumber: 'MBL-PNW-2611',
            expiryDate: '2028-07',
            manufacturer: 'Muscle Blast Nutrition',
            distributor: 'Muscle Mafia Flagship — Hyderabad',
            authenticityNote: 'Tamper-evident MB branded cap shrink-seal and printed batch verification code.',
            isFeatured: true,
            isBestSeller: true,
            isTrending: true,
            isSampleListing: false,
            popularityScore: 101,
          },
          {
            sellerId: hydSellerId,
            categoryId: catBySlug.get('creatine-monohydrate')!,
            name: 'Pure Creatine Micronized (250 g)',
            slug: 'muscle-blast-pure-creatine-micronized-250g',
            brand: 'Muscle Blast',
            description:
              'Micronized creatine monohydrate formula supplying 3g of 100% pure creatine monohydrate per serving in Blueberry flavour with 62 servings per canister.',
            mrp: 1299,
            discountPrice: 899,
            flavorsJson: JSON.stringify(['Blueberry', 'Unflavoured']),
            sizesJson: JSON.stringify(['250 g (0.55 lb / 62 Servings)']),
            stock: 35,
            imageUrl: AI_MB_CREATINE_IMG,
            batchNumber: 'MBL-CR250-2611',
            expiryDate: '2028-08',
            manufacturer: 'Muscle Blast Nutrition',
            distributor: 'Muscle Mafia Flagship — Hyderabad',
            authenticityNote: 'Factory MB tamper-evident neck wrap and lot date printed on the jar.',
            isFeatured: true,
            isBestSeller: true,
            isTrending: true,
            isSampleListing: false,
            popularityScore: 100,
          },
          {
            sellerId: hydSellerId,
            categoryId: catBySlug.get('mass-gainers')!,
            name: 'Super Mass Gainer (3 kg)',
            slug: 'labrada-super-mass-gainer-3kg',
            brand: 'Labrada',
            description:
              'Nutraceutical mass gainer providing 1,246 kcal, 40g protein, and 265g carbohydrates when prepared as directed on the label. Formulated for adults looking to increase daily caloric and protein intake.',
            mrp: 4999,
            discountPrice: 3699,
            flavorsJson: JSON.stringify(['Chocolate Ice Cream', 'Vanilla']),
            sizesJson: JSON.stringify(['3 kg (6.61 lb)']),
            stock: 20,
            imageUrl: '/assets/aistudio/WhatsApp_Image_2026-11-29_at_12.35.57_PM__2__1bf25d59.jpeg',
            batchNumber: 'LAB-SMG3K-2610',
            expiryDate: '2028-04',
            manufacturer: 'Labrada Nutrition (India Licensed Pack)',
            distributor: 'Muscle Mafia Flagship — Hyderabad',
            authenticityNote: 'Original printed Labrada Quality Guarantee black neck shrink-seal.',
            isFeatured: false,
            isBestSeller: true,
            isTrending: true,
            isSampleListing: false,
            popularityScore: 99,
          },
          {
            sellerId: hydSellerId,
            categoryId: catBySlug.get('mass-gainers')!,
            name: 'Super Top Gainer (2.7 kg)',
            slug: 'deca-nutrition-super-top-gainer-2-7kg',
            brand: 'Deca Nutrition',
            description:
              'High-calorie weight gainer delivering 600 calories per serving from a blend of whey and micellar casein protein with complex carbohydrates, inulin dietary fibre, and flaxseed oil.',
            mrp: 3899,
            discountPrice: 2899,
            flavorsJson: JSON.stringify(['Chocolate Ice Cream']),
            sizesJson: JSON.stringify(['2.7 kg (6 lb)', '1 kg (2.2 lb)']),
            stock: 26,
            imageUrl: '/assets/aistudio/WhatsApp_Image_2026-11-29_at_12.35.58_PM__1__2e169116.jpeg',
            batchNumber: 'DECA-STG-2610',
            expiryDate: '2028-02',
            manufacturer: 'Deca Nutrition India',
            distributor: 'Muscle Mafia Flagship — Hyderabad',
            authenticityNote: 'Factory-sealed canister with printed batch number and FSSAI declaration.',
            isFeatured: false,
            isBestSeller: false,
            isTrending: true,
            isSampleListing: false,
            popularityScore: 96,
          },
          {
            sellerId: hydSellerId,
            categoryId: catBySlug.get('mass-gainers')!,
            name: 'Prime Series King Mammoth Mass Gainer (3 kg)',
            slug: 'big-flex-king-mammoth-mass-gainer-3kg',
            brand: 'Big Flex',
            description:
              'Prime Series mass gainer supplying 572 calories, 15g protein, 120g carbohydrates, and 3g creatine per serving with added ashwagandha and tribulus terrestris in Chocolate Cookies flavour.',
            mrp: 4299,
            discountPrice: 3099,
            flavorsJson: JSON.stringify(['Chocolate Cookies', 'Belgian Chocolate']),
            sizesJson: JSON.stringify(['3 kg (6.6 lb)']),
            stock: 19,
            imageUrl: '/assets/aistudio/WhatsApp_Image_2026-11-29_at_12.35.58_PM_6f0f52f4.jpeg',
            batchNumber: 'BFX-KM3K-2611',
            expiryDate: '2028-05',
            manufacturer: 'Big Flex Lifescience Pvt. Ltd.',
            distributor: 'Muscle Mafia Flagship — Hyderabad',
            authenticityNote: "Silver-capped sealed tub with official Let'sVerify QR authentication sticker on lid.",
            isFeatured: false,
            isBestSeller: false,
            isTrending: true,
            isSampleListing: false,
            popularityScore: 94,
          },
          {
            sellerId: hydSellerId,
            categoryId: catBySlug.get('vitamins-and-minerals')!,
            name: 'DHT Blocker Biotin & Beta-Sitosterol (60 Tablets)',
            slug: 'hk-vitals-dht-blocker-60-tablets',
            brand: 'HK Vitals',
            description:
              'Daily nutraceutical tablet supplement formulated with Biotin and Beta-Sitosterol alongside plant extracts and essential micronutrients. Follow the recommended daily dosage printed on the pack.',
            mrp: 699,
            discountPrice: 549,
            flavorsJson: JSON.stringify(['Unflavoured Tablets']),
            sizesJson: JSON.stringify(['60 Tablets']),
            stock: 32,
            imageUrl: '/assets/aistudio/WhatsApp_Image_2026-11-29_at_12.35.59_PM_a2b15526.jpeg',
            batchNumber: 'HKV-DHT-2611',
            expiryDate: '2028-06',
            manufacturer: 'Bright Lifecare Pvt. Ltd. (HealthKart)',
            distributor: 'Muscle Mafia Flagship — Hyderabad',
            authenticityNote: 'Sealed HK Vitals retail pack with printed FSSAI license, MRP, and lot number.',
            isFeatured: false,
            isBestSeller: false,
            isTrending: true,
            isSampleListing: false,
            popularityScore: 92,
          },
          {
            sellerId: hydSellerId,
            categoryId: catBySlug.get('creatine-monohydrate')!,
            name: 'Micronized Creatine Monohydrate 200 Mesh',
            slug: 'micronized-creatine-monohydrate-200-mesh',
            brand: 'MuscleBlaze',
            description:
              '100% pure unflavoured micronized creatine monohydrate (3g per serving) with zero fillers, sweeteners, or artificial colours. Ultra-fine 200-mesh granulation dissolves cleanly in water or post-workout shakes.',
            mrp: 1399,
            discountPrice: 999,
            flavorsJson: JSON.stringify(['Unflavoured', 'Citrus Blast']),
            sizesJson: JSON.stringify(['100 g (33 Servings)', '250 g (83 Servings)']),
            stock: 65,
            imageUrl: CREATINE_IMG,
            batchNumber: 'MB-CR-260711',
            expiryDate: '2028-07',
            manufacturer: 'Bright Lifecare Pvt. Ltd.',
            distributor: 'Muscle Mafia Flagship Hyderabad (Direct Stock)',
            authenticityNote: 'Scratch-off SMS authentication code under outer cap seal. Sample listing.',
            isFeatured: true,
            isBestSeller: true,
            isTrending: true,
            isSampleListing: true,
            popularityScore: 95,
          },
          {
            sellerId: mumSellerId,
            categoryId: catBySlug.get('pre-workout')!,
            name: 'C4 Original Explosive Pre-Workout Formula',
            slug: 'c4-original-pre-workout-formula',
            brand: 'Cellucor',
            description:
              'Contains 150mg caffeine, 1.6g CarnoSyn beta-alanine, and 1g creatine nitrate per 6.5g scoop. Take one scoop mixed with 200ml water 20–30 minutes before training. Do not exceed recommended daily serving.',
            mrp: 3199,
            discountPrice: 2499,
            flavorsJson: JSON.stringify(['Fruit Punch', 'Icy Blue Razz', 'Watermelon']),
            sizesJson: JSON.stringify(['30 Servings (195 g)', '60 Servings (390 g)']),
            stock: 31,
            imageUrl: PREWORKOUT_IMG,
            batchNumber: 'C4-MUM-2603K',
            expiryDate: '2027-09',
            manufacturer: 'Nutrabolt / Woodbolt Distribution',
            distributor: 'Paradise Nutrition India (Authorized Importer)',
            authenticityNote: 'Includes moisture-lock induction seal and importer hologram. Sample listing.',
            isFeatured: true,
            isBestSeller: false,
            isTrending: true,
            isSampleListing: true,
            popularityScore: 89,
          },
          {
            sellerId: blrSellerId,
            categoryId: catBySlug.get('bcaa-and-eaa')!,
            name: 'Xtend Original 7G BCAA + Electrolytes',
            slug: 'xtend-original-7g-bcaa-electrolytes',
            brand: 'Scivation',
            description:
              'Sugar-free intra-workout drink mix providing 7g BCAAs in a 2:1:1 ratio along with 1,140mg electrolyte blend (sodium, potassium) to support hydration during intense sessions.',
            mrp: 2999,
            discountPrice: 2349,
            flavorsJson: JSON.stringify(['Glacial Grape', 'Blue Raspberry Ice', 'Mango Madness']),
            sizesJson: JSON.stringify(['30 Servings (420 g)', '90 Servings (1.26 kg)']),
            stock: 24,
            imageUrl: BCAA_GEAR_IMG,
            batchNumber: 'XTD-BLR-2606P',
            expiryDate: '2028-01',
            manufacturer: 'Scivation Inc.',
            distributor: 'Unlimited Nutrition India Pvt. Ltd.',
            authenticityNote: 'Tamper-evident shrink sleeve and distributor lot verification code. Sample listing.',
            isFeatured: false,
            isBestSeller: true,
            isTrending: true,
            isSampleListing: true,
            popularityScore: 84,
          },
          {
            sellerId: mumSellerId,
            categoryId: catBySlug.get('protein-bars')!,
            name: '20G Dark Cocoa Almond Protein Bar Box (Pack of 6)',
            slug: '20g-dark-cocoa-almond-protein-bar-box',
            brand: 'RiteBite Max Protein',
            description:
              'Pack of six 67g protein bars delivering 20g protein blend (whey, soy, casein) and 5g dietary fibre per bar with roasted almonds and dark cocoa coating.',
            mrp: 900,
            discountPrice: 760,
            flavorsJson: JSON.stringify(['Choco Almond', 'Choco Berry', 'Peanut Butter']),
            sizesJson: JSON.stringify(['Box of 6 Bars', 'Box of 12 Bars']),
            stock: 58,
            imageUrl: GAINER_IMG,
            batchNumber: 'RB-BAR-2609M',
            expiryDate: '2027-06',
            manufacturer: 'Naturell India Pvt. Ltd.',
            distributor: 'Deccan Core Nutrition Mumbai',
            authenticityNote: 'Factory-sealed retail carton with printed FSSAI and lot date. Sample listing.',
            isFeatured: false,
            isBestSeller: false,
            isTrending: true,
            isSampleListing: true,
            popularityScore: 76,
          },
          {
            sellerId: hydSellerId,
            categoryId: catBySlug.get('vitamins-and-minerals')!,
            name: 'Daily Athlete Multivitamin + Triple Strength Omega-3',
            slug: 'daily-athlete-multivitamin-omega-3',
            brand: 'GNC Pro Performance',
            description:
              'Daily micronutrient pack combining essential B-complex vitamins, Vitamin D3, zinc, magnesium, and molecularly distilled fish oil capsules for routine dietary supplementation.',
            mrp: 1899,
            discountPrice: 1449,
            flavorsJson: JSON.stringify(['Unflavoured Softgels & Tablets']),
            sizesJson: JSON.stringify(['60 Servings Bottle', '120 Servings Bottle']),
            stock: 47,
            imageUrl: CREATINE_IMG,
            batchNumber: 'GNC-HYD-2608V',
            expiryDate: '2028-03',
            manufacturer: 'Guardian Healthcare Services Pvt. Ltd.',
            distributor: 'Muscle Mafia Flagship Hyderabad',
            authenticityNote: 'Official GNC India holographic bottle seal and printed batch number. Sample listing.',
            isFeatured: false,
            isBestSeller: false,
            isTrending: false,
            isSampleListing: true,
            popularityScore: 73,
          },
          {
            sellerId: hydSellerId,
            categoryId: catBySlug.get('gym-accessories')!,
            name: 'Matte Black Insulated Steel Shaker + Heavy Wrist Wraps Kit',
            slug: 'matte-black-steel-shaker-wrist-wraps-kit',
            brand: 'Muscle Mafia Gear',
            description:
              '750ml double-wall matte black 304 stainless steel leak-proof shaker paired with 18-inch reinforced cotton-elastic lifting wrist wraps with thumb loops.',
            mrp: 1599,
            discountPrice: 1199,
            flavorsJson: JSON.stringify(['Matte Black / Red Trim', 'Matte Black / Gold Trim']),
            sizesJson: JSON.stringify(['Standard Kit (750ml + 18" Wraps)']),
            stock: 53,
            imageUrl: BCAA_GEAR_IMG,
            batchNumber: 'MM-GEAR-2601',
            expiryDate: 'N/A — Non-perishable Gear',
            manufacturer: 'Muscle Mafia Accessories Division',
            distributor: 'Muscle Mafia Flagship — Natraj Nagar, Hyderabad',
            authenticityNote: 'Quality-inspected in Hyderabad prior to dispatch. Sample listing.',
            isFeatured: true,
            isBestSeller: true,
            isTrending: false,
            isSampleListing: true,
            popularityScore: 86,
          },
        ])
        .onConflictDoNothing()
        .returning();

      // 4. Seed sample customer reviews
      const reviewerId = userByUid.get('seed-customer-reviewer');
      if (reviewerId && insertedProducts.length >= 4) {
        await db.insert(reviews).values([
          {
            productId: insertedProducts[0].id,
            userId: reviewerId,
            reviewerName: 'Arjun Kulkarni (Hyderabad)',
            rating: 5,
            title: 'Verified batch seal & fast Erragadda delivery',
            comment:
              'Scanned the importer code on arrival and confirmed the batch immediately. Delivered to Kukatpally the very next morning in tamper-proof packaging.',
          },
          {
            productId: insertedProducts[3].id,
            userId: reviewerId,
            reviewerName: 'Sneha Reddy (Bengaluru)',
            rating: 5,
            title: 'Clean unflavoured micronized texture',
            comment:
              'Dissolves effortlessly in water with zero grit. Clear batch and expiry printed right on the canister and matched the listing details.',
          },
          {
            productId: insertedProducts[4].id,
            userId: reviewerId,
            reviewerName: 'Pranav Mehta (Pune)',
            rating: 4,
            title: 'Genuine sealed tub, 3-day delivery to Pune',
            comment:
              'Induction seal was intact and flavor matched my previous tubs. Tracking updates were accurate from dispatch to doorstep.',
          },
        ]);
      }

      // 5. Seed starter offers & promotional banners
      await db
        .insert(offers)
        .values([
          {
            code: 'STRENGTH10',
            title: '10% Off Orders Above ₹2,999',
            description: 'Applicable across verified Whey Protein, Creatine, and Pre-Workout stacks.',
            discountPercent: 10,
            minOrderAmount: 2999,
            isActive: true,
          },
          {
            code: 'HYDFIRST5',
            title: '5% Welcome Offer — All India',
            description: 'Valid on your first Muscle Mafia marketplace order above ₹999.',
            discountPercent: 5,
            minOrderAmount: 999,
            isActive: true,
          },
        ])
        .onConflictDoNothing();

      await db
        .insert(banners)
        .values([
          {
            title: 'FUEL YOUR STRENGTH.',
            subtitle:
              'Verified authentic supplements from trusted Indian nutrition shops. Same-day Hyderabad dispatch from Natraj Nagar & Pan-India insured shipping.',
            ctaLabel: 'Shop Supplements',
            ctaLink: '/shop',
            imageUrl: HERO_IMG,
            isActive: true,
            displayOrder: 1,
          },
        ])
        .onConflictDoNothing();
    } catch (error) {
      seedPromise = null;
      console.error('Database seed error:', error);
      throw new Error('Failed to initialize marketplace catalog.', { cause: error });
    }
  })();

  return seedPromise;
}
