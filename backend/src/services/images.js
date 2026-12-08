/**
 * Photos from Unsplash (https://unsplash.com, free under the Unsplash License), each checked to load
 * and reviewed by eye. Listings, organisations and pickup verifications pick one deterministically
 * from the pool for their category, so the same record always shows the same photo.
 */
const u = (id) => `https://images.unsplash.com/${id}`;

const POOLS = {
  cooked_meal: [
    'photo-1589302168068-964664d93dc0', // biryani on a plate
    'photo-1631515243349-e0cb75fb8d3a', // rice and meat bowl
    'photo-1767114915989-c6ab3c8fc42e', // bowls of Indian food with rice
    'photo-1762922425226-8cfe6987e7b0', // curry with naan
    'photo-1788603092417-a01e665e0ab2', // dal and basmati rice
    'photo-1789991894901-440c1f00edb3', // thali with dal, rice, roti
    'photo-1742281257707-0c7f7e5ca9c6', // thalis
    'photo-1567337710282-00832b415979', // roti in a steel tray
    'photo-1576846806147-8065a16f89b0', // roti
    'photo-1555244162-803834f70033', // buffet chafing dishes
  ],
  bakery: [
    'photo-1509440159596-0249088772ff', // rustic loaves
    'photo-1605002619349-82dce91bcee0', // bread in a paper bag
    'photo-1746632331935-d912a7f6a11d', // fresh loaves
    'photo-1623334044303-241021148842', // croissants
    'photo-1534432182912-63863115e106', // bakery display
  ],
  produce: [
    'photo-1590779033100-9f60a05a013d', // assorted vegetables
    'photo-1785670719039-97d931c57436', // market stall vegetables
    'photo-1619566636858-adf3ef46400b', // basket of fruit
    'photo-1635341083777-5f93a755e916', // crate of fruit and vegetables
    'photo-1757813093932-066e2669fdca', // vegetables in crates
  ],
  packaged: [
    'photo-1608686207856-001b95cf60ca', // bags of food packets
    'photo-1599059813005-11265ba4b4ce', // sorting food donations
  ],
  dairy: [
    'photo-1550583724-b2692b85b150', // milk being poured
    'photo-1523473827533-2a64d0d36748', // milk bottles
  ],
  sweets: [
    'photo-1758910536889-43ce7b3199fd', // Indian sweets in a shop
    'photo-1778448806852-db6a837fa98f', // jalebi
    'photo-1782033032439-a2c656ca2f59', // sweets display case
  ],
  beverages: [
    'photo-1603569283847-aa295f0d016a', // fresh juices in bottles
    'photo-1613637069737-2cce919a4ab7', // juice bottles with citrus
    'photo-1650547001322-145ff2c0bed7', // bottled juice
  ],
};

const AVATARS = {
  restaurant: ['photo-1552566626-52f8b828add9', 'photo-1695094411862-0e047fbddcb1'],
  hotel: ['photo-1779301674216-506de8607c87', 'photo-1695094411862-0e047fbddcb1'],
  canteen: ['photo-1783943432141-0ecea1ed213b', 'photo-1588416820614-f8d6ac6cea56'],
  caterer: ['photo-1555244162-803834f70033', 'photo-1722477936580-84aa10762b0b'],
  event_organizer: ['photo-1773409414133-9c5d141cb4c5', 'photo-1722477936580-84aa10762b0b'],
  bakery: ['photo-1711672284661-bd70e38f31b2', 'photo-1775637659246-a508a5baa4eb', 'photo-1785746725059-0a11fbf94c04'],
  grocery: ['photo-1757813093932-066e2669fdca'],
  other_donor: ['photo-1783943432141-0ecea1ed213b'],
};

const VERIFICATION = [
  'photo-1543353071-c953d88f7033', // cooked food packed on a tray
  'photo-1597974828431-9078248d8cc9', // take-out containers handed over
  'photo-1543352632-5a4b24e4d2a6', // sealed glass containers
  'photo-1620455800201-7f00aeef12ed', // loading boxes into a van
  'photo-1612630741022-b29ec17d013d', // courier at the van
  'photo-1588964895597-cfccd6e2dbf9', // produce in a carton
];

/** Stable small hash so an id always maps to the same photo. */
function pick(list, seed) {
  const s = String(seed ?? '');
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return list[h % list.length];
}

export const listingImage = (category, seed) => u(pick(POOLS[category] ?? POOLS.cooked_meal, seed));

/** Donor organisations get a venue photo; receivers show initials instead. */
export const avatarImage = (orgType, seed) => (AVATARS[orgType] ? u(pick(AVATARS[orgType], seed)) : null);

/** Two pickup verification photos: the packed food and the loading/handover. */
export function verificationPhotos(seed) {
  const first = pick(VERIFICATION.slice(0, 3), seed);
  const second = pick(VERIFICATION.slice(3), `${seed}-load`);
  return [u(first), u(second)];
}
