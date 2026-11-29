const crypto = require('crypto');

// UID 8 digit acak (kriptografis). Keunikan dijamin oleh UNIQUE KEY di database;
// pemanggil mencoba ulang bila terjadi tabrakan.
function generateUid() {
  return String(crypto.randomInt(10000000, 100000000));
}

module.exports = { generateUid };
