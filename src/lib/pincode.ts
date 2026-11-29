import type { DeliveryMode, PincodeQuote } from '../types/marketplace.ts';

const FREE_SHIPPING_THRESHOLD = 2499;

export function evaluatePincode(rawPincode: string, subtotal = 0): PincodeQuote {
  const pincode = rawPincode.trim();
  if (!/^[1-9][0-9]{5}$/.test(pincode)) {
    return {
      valid: false,
      serviceable: false,
      pincode,
      regionLabel: 'Invalid Pincode',
      localDeliveryAvailable: false,
      storePickupAvailable: true,
      panIndiaShippingAvailable: false,
      estimatedDays: '—',
      deliveryCharges: {
        local_delivery: 0,
        store_pickup: 0,
        pan_india_shipping: 0,
      },
      freeShippingThreshold: FREE_SHIPPING_THRESHOLD,
      message: 'Enter a valid 6-digit Indian pincode (e.g. 500018 for Erragadda, Hyderabad).',
    };
  }

  const isHyderabadLocal = pincode.startsWith('500') || pincode.startsWith('501') || pincode.startsWith('502');
  const isSouthMetro =
    pincode.startsWith('560') || // Bengaluru
    pincode.startsWith('600') || // Chennai
    pincode.startsWith('50') ||  // Telangana / AP
    pincode.startsWith('52') ||
    pincode.startsWith('53');
  const isMajorMetro =
    pincode.startsWith('110') || // Delhi NCR
    pincode.startsWith('400') || // Mumbai
    pincode.startsWith('411') || // Pune
    pincode.startsWith('700') || // Kolkata
    pincode.startsWith('380');   // Ahmedabad

  const freeEligible = subtotal >= FREE_SHIPPING_THRESHOLD;

  if (isHyderabadLocal) {
    return {
      valid: true,
      serviceable: true,
      pincode,
      regionLabel: 'Hyderabad & Secunderabad Local Zone',
      localDeliveryAvailable: true,
      storePickupAvailable: true,
      panIndiaShippingAvailable: true,
      estimatedDays: 'Same Day / Next Day',
      deliveryCharges: {
        local_delivery: freeEligible ? 0 : 49,
        store_pickup: 0,
        pan_india_shipping: freeEligible ? 0 : 79,
      },
      freeShippingThreshold: FREE_SHIPPING_THRESHOLD,
      message:
        'Local Hyderabad delivery available from Natraj Nagar, Erragadda hub, or free direct store pickup.',
    };
  }

  if (isSouthMetro || isMajorMetro) {
    return {
      valid: true,
      serviceable: true,
      pincode,
      regionLabel: 'Metro Express Pan-India Zone',
      localDeliveryAvailable: false,
      storePickupAvailable: true,
      panIndiaShippingAvailable: true,
      estimatedDays: '2–4 Business Days',
      deliveryCharges: {
        local_delivery: 0,
        store_pickup: 0,
        pan_india_shipping: freeEligible ? 0 : 99,
      },
      freeShippingThreshold: FREE_SHIPPING_THRESHOLD,
      message: 'Express Pan-India courier shipping available with batch-sealed packaging.',
    };
  }

  return {
    valid: true,
    serviceable: true,
    pincode,
    regionLabel: 'Standard Pan-India Delivery Zone',
    localDeliveryAvailable: false,
    storePickupAvailable: true,
    panIndiaShippingAvailable: true,
    estimatedDays: '4–6 Business Days',
    deliveryCharges: {
      local_delivery: 0,
      store_pickup: 0,
      pan_india_shipping: freeEligible ? 0 : 129,
    },
    freeShippingThreshold: FREE_SHIPPING_THRESHOLD,
    message: 'Pan-India insured courier delivery serviceable to this pincode.',
  };
}

export function computeDeliveryCharge(
  pincode: string,
  deliveryMode: DeliveryMode,
  subtotal: number
): { charge: number; eta: string; valid: boolean; error?: string } {
  if (deliveryMode === 'store_pickup') {
    return {
      charge: 0,
      eta: 'Ready within 2 hours at Natraj Nagar, Erragadda Store',
      valid: true,
    };
  }
  const quote = evaluatePincode(pincode, subtotal);
  if (!quote.valid || !quote.serviceable) {
    return { charge: 0, eta: '—', valid: false, error: quote.message };
  }
  if (deliveryMode === 'local_delivery' && !quote.localDeliveryAvailable) {
    return {
      charge: 0,
      eta: '—',
      valid: false,
      error: 'Local delivery is available for Hyderabad pincodes (500xxx–502xxx). Choose Pan-India Shipping instead.',
    };
  }
  return {
    charge: quote.deliveryCharges[deliveryMode],
    eta: quote.estimatedDays,
    valid: true,
  };
}
