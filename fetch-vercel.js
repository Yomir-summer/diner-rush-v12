const https = require('https');
https.get('https://diner-rush-games.vercel.app/assets/index-WLUk7ySz.js', (res) => {
  let data = '';
  res.on('data', (chunk) => data += chunk);
  res.on('end', () => {
    const matches = data.match(/primary-btn-texture[^"']*/g);
    console.log(matches);
  });
});
