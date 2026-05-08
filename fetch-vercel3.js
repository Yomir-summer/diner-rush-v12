import https from 'https';
https.get('https://diner-rush-games.vercel.app/', (res) => {
  let data = '';
  res.on('data', (chunk) => data += chunk);
  res.on('end', () => {
    const matches = data.match(/src="([^"]*)"/g);
    console.log(matches);
  });
});
