/**
 * Text for the D-Zone support pop-up, keyed by the `key` of an `info` modal.
 * Each entry is a title and a list of [heading, text] blocks (heading optional).
 */
export const DZONE_INFO = {
  faq: {
    title: 'Frequently Asked Questions',
    blocks: [
      ['How much is delivery?', 'Enter your pincode at checkout and the delivery charge is shown before you pay.'],
      ['How do I track my order?', 'Use “Track your order” in the footer, or sign in and open your orders.'],
      ['Can I return an item?', 'Yes. Ask for a return or exchange within 7 days of delivery. The item must be unused, with its original tags and packaging.'],
      ['Do products have a warranty?', 'Yes. Products carry a 12-month warranty against manufacturing defects across India.'],
      ['How do I choose a helmet size?', 'Measure around your head about 1 inch above your eyebrows, then compare it with the sizes on the product. A new helmet should feel snug without painful pressure points.'],
    ],
  },
  shipping: {
    title: 'Shipping & Delivery',
    blocks: [
      ['Where we deliver', 'We ship across India through courier partners. Enter your pincode at checkout to confirm delivery to your address.'],
      ['Delivery charges', 'The charge depends on your order and pincode, and is shown at checkout before you pay.'],
      ['Tracking', 'Follow your order from “Track your order” in the footer, or from your D-Zone account.'],
    ],
  },
  returns: {
    title: 'Returns & Refunds',
    blocks: [
      ['7-day returns', 'Ask for a return or exchange within 7 days of delivery through “Contact Us”.'],
      ['Condition', 'The item must be unused and undamaged, with its original tags, protective films and packaging. Helmets with peeled visor stickers or scratched shells cannot be accepted, for safety reasons.'],
      ['Refunds', 'Once we have inspected the item, we start the refund within 48 hours. It reaches your original payment method within 3-5 business days.'],
    ],
  },
  warranty: {
    title: 'D-Zone Product Warranty',
    blocks: [
      [null, 'All D-Zone, Dream Moto, and Decore Dreams products manufactured via Dream Plastics carry a 12-month standard manufacturing defect warranty across India.'],
    ],
  },
  care: {
    title: 'Product Care Guide',
    blocks: [
      [null, 'Clean polymer organizers and ABS motorcycle holders with a damp microfiber cloth and mild neutral soap. Avoid abrasive solvents on ceramic glazes and helmet visors.'],
    ],
  },
  privacy: {
    title: 'Privacy Policy',
    blocks: [
      ['Information we collect', 'We collect the details needed to fulfil your order: name, delivery address, email and mobile number. We do not store card numbers or banking passwords; payments are processed by our payment gateway.'],
      ['How we use it', 'We use your details to process orders, send tracking updates, prevent fraud, and send offers if you subscribed to them.'],
      ['Creator partner applications', 'If you apply to the creator partner programme, we store the details you submit, use them to review your application, and email you about its status.'],
    ],
  },
  terms: {
    title: 'Terms & Conditions',
    blocks: [
      [null, 'By using D-Zone or buying from it, you agree to these terms.'],
      ['Product use and safety', 'No protective gear can prevent injury in every impact. Always ride responsibly and within legal limits.'],
      ['Prices and availability', 'Prices are in Indian Rupees and include GST. We may change prices or discontinue products without prior notice.'],
    ],
  },
};
