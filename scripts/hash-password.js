'use strict';
/* Prints an scrypt hash for ADMIN_PASSWORD_HASH and a random SESSION_SECRET.
   Usage:  node scripts/hash-password.js            (asks for the password, input hidden)
   The password itself is never written anywhere. */
const crypto = require('crypto');
const readline = require('readline');
const {hashPassword} = require('../api/_lib/auth');

function ask(q) {
  return new Promise(resolve => {
    const rl = readline.createInterface({input: process.stdin, output: process.stdout, terminal: true});
    rl._writeToOutput = s => { if (!rl.muted) rl.output.write(s); };
    rl.question(q, a => { rl.close(); process.stdout.write('\n'); resolve(a); });
    rl.muted = true;
  });
}

(async () => {
  const pw = await ask('Bagong admin password (12+ karakter): ');
  if (pw.length < 12) { console.error('Masyadong maikli. Gumamit ng 12 o higit pang karakter.'); process.exit(1); }
  if (await ask('Ulitin ang password: ') !== pw) { console.error('Hindi magkatugma.'); process.exit(1); }
  console.log('\nVercel > Project > Settings > Environment Variables (Type: Secret, Environment: Production).');
  console.log('Kopyahin ang bawat VALUE at i-paste sa "Value" box (hindi sa "Key" box):\n');
  console.log('1) Key:   ADMIN_PASSWORD_HASH');
  console.log('   Value: ' + hashPassword(pw) + '\n');
  console.log('2) Key:   SESSION_SECRET');
  console.log('   Value: ' + crypto.randomBytes(32).toString('base64url') + '\n');
  console.log('Pagkatapos: Deployments > ... > Redeploy.');
})();
