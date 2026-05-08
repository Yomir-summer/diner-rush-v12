import https from 'https';
https.get('https://diner-rush-games.vercel.app/assets/index-WLUk7ySz.js', (res) => {
  let data = '';
  res.on('data', (chunk) => data += chunk);
  res.on('end', () => {
    const matches = data.match(/UI\/primary-btn-texture.png/g);
    console.log(matches);
  });
});
