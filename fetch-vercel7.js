import https from 'https';
https.get('https://diner-rush-games.vercel.app/assets/index-WLUk7ySz.js', (res) => {
  let data = '';
  res.on('data', (chunk) => data += chunk);
  res.on('end', () => {
    const matches = data.match(/.{0,30}backgroundImage.{0,30}/g);
    console.log(matches);
  });
});
