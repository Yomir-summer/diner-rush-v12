import https from 'https';
https.get('https://diner-rush-games.vercel.app/assets/index-WLUk7ySz.js', (res) => {
  let data = '';
  res.on('data', (chunk) => data += chunk);
  res.on('end', () => {
    console.log(data.length);
    console.log(data.substring(0, 100));
  });
});
