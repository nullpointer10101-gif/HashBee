const https = require('https');

function getDeploys(key, srvId) {
  return new Promise((resolve) => {
    https.get(`https://api.render.com/v1/services/${srvId}/deploys?limit=20`, {
      headers: { 'Authorization': 'Bearer ' + key, 'Accept': 'application/json' }
    }, res => {
      let b = '';
      res.on('data', d => b += d);
      res.on('end', () => {
        try {
          const list = JSON.parse(b);
          console.log(`Deploys for ${srvId}:`);
          for (const d of list) {
            console.log(d.deploy.id, d.deploy.status, d.deploy.createdAt, d.deploy.commit?.message?.slice(0, 50));
          }
          resolve();
        } catch(e) { console.error(b); resolve(); }
      });
    });
  });
}

async function run() {
  await getDeploys('rnd_mNBPRoWdCxKYkZKBFWYUGtYOpufM', 'srv-dauha0ugekts73efbshg');
  await getDeploys('rnd_DYpISzj9r6dEEZVGA1gWtQ2inse2', 'srv-db8cj7m7bikc73bbjb0g');
}
run();
