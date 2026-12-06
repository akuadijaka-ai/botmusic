require('dotenv').config();
require('./stay-alive.js');
const { Client, GatewayIntentBits } = require('discord.js');
const { DisTube } = require('distube');
const { SpotifyPlugin } = require('@distube/spotify');
const { YouTubePlugin } = require('@distube/youtube');
const { YtDlpPlugin } = require('@distube/yt-dlp');
const ffmpegPath = require('ffmpeg-static');

const PREFIX = process.env.PREFIX || 'R!';

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.GuildVoiceStates,
    GatewayIntentBits.MessageContent,
  ],
});

const distube = new DisTube(client, {
  plugins: [new SpotifyPlugin(), new YouTubePlugin(), new YtDlpPlugin()],
  ffmpeg: { path: ffmpegPath },
});

console.log('Plugin aktif:', distube.plugins.map((p) => p.constructor.name));

client.once('clientReady', () => {
  console.log(`✅ Bot online sebagai ${client.user.tag}`);
});

client.on('messageCreate', async (message) => {
  if (message.author.bot || !message.guild) return;
  if (!message.content.startsWith(PREFIX)) return;

  const args = message.content.slice(PREFIX.length).trim().split(/\s+/);
  const command = args.shift().toLowerCase();
  const voiceChannel = message.member.voice.channel;
  const queue = distube.getQueue(message);

  try {
    switch (command) {
      case 'play':
      case 'p': {
        if (!voiceChannel) return message.reply('❌ Masuk ke voice channel dulu!');
        const query = args.join(' ');
        if (!query) return message.reply('❌ Contoh: `R!play judul lagu atau link`');
        await distube.play(voiceChannel, query, {
          member: message.member,
          textChannel: message.channel,
          message,
        });
        break;
      }

      case 'skip':
        if (!queue) return message.reply('❌ Tidak ada lagu yang diputar.');
        if (queue.songs.length <= 1) {
          await queue.stop();
          return message.reply('⏭️ Lagu terakhir, bot berhenti.');
        }
        await queue.skip();
        message.reply('⏭️ Lagu dilewati.');
        break;

      case 'stop':
      case 'leave':
        if (!queue) return message.reply('❌ Tidak ada lagu yang diputar.');
        await queue.stop();
        message.reply('⏹️ Musik dihentikan.');
        break;

      case 'pause':
        if (!queue) return message.reply('❌ Tidak ada lagu yang diputar.');
        queue.pause();
        message.reply('⏸️ Dijeda.');
        break;

      case 'resume':
        if (!queue) return message.reply('❌ Tidak ada lagu yang diputar.');
        queue.resume();
        message.reply('▶️ Dilanjutkan.');
        break;

      case 'volume':
      case 'vol': {
        if (!queue) return message.reply('❌ Tidak ada lagu yang diputar.');
        const vol = parseInt(args[0]);
        if (isNaN(vol) || vol < 0 || vol > 100)
          return message.reply('❌ Volume harus 0-100.');
        queue.setVolume(vol);
        message.reply(`🔊 Volume: **${vol}%**`);
        break;
      }

      case 'queue':
      case 'q': {
        if (!queue) return message.reply('❌ Antrian kosong.');
        const list = queue.songs
          .slice(0, 10)
          .map((s, i) => `${i === 0 ? '▶️' : `${i}.`} ${s.name} - \`${s.formattedDuration}\``)
          .join('\n');
        message.reply(`🎶 **Antrian**\n${list}`);
        break;
      }

      case 'remove':
      case 'rm': {
        if (!queue) return message.reply('❌ Antrian kosong.');
        const n = parseInt(args[0]);
        if (isNaN(n) || n < 1 || n >= queue.songs.length)
          return message.reply('❌ Pakai nomor dari `R!queue`. Contoh: `R!remove 2`');
        const [removed] = queue.songs.splice(n, 1);
        message.reply(`🗑️ Dihapus dari antrian: **${removed.name}**`);
        break;
      }

      case 'clear': {
        if (!queue) return message.reply('❌ Antrian kosong.');
        if (queue.songs.length <= 1) return message.reply('❌ Tidak ada lagu di antrian.');
        const jumlah = queue.songs.length - 1;
        queue.songs.splice(1);
        message.reply(`🗑️ ${jumlah} lagu dihapus dari antrian. Lagu yang sedang diputar tetap jalan.`);
        break;
      }

      case 'loop': {
        if (!queue) return message.reply('❌ Tidak ada lagu yang diputar.');
        const next = (queue.repeatMode + 1) % 3; // 0 mati, 1 lagu, 2 antrian
        queue.setRepeatMode(next);
        message.reply(`🔁 Loop: **${['Mati', 'Lagu', 'Antrian'][next]}**`);
        break;
      }

      case 'help':
        message.reply(
          '**Perintah:** `R!play` `R!skip` `R!stop` `R!pause` `R!resume` `R!volume` `R!queue` `R!remove` `R!clear` `R!loop`'
        );
        break;
    }
  } catch (err) {
    console.error(err);
    message.reply('⚠️ Terjadi error: ' + err.message.slice(0, 200));
  }
});

distube
  .on('playSong', (queue, song) => {
    queue.textChannel?.send(`🎵 Sedang diputar: **${song.name}** - \`${song.formattedDuration}\``);
  })
  .on('addSong', (queue, song) => {
    queue.textChannel?.send(`✅ Ditambahkan: **${song.name}** - \`${song.formattedDuration}\``);
  })
  .on('addList', (queue, playlist) => {
    queue.textChannel?.send(`✅ Playlist ditambahkan: **${playlist.name}** (${playlist.songs.length} lagu)`);
  })
  .on('error', (error, queue) => {
    console.error(error);
    queue?.textChannel?.send('⚠️ Error: ' + error.message.slice(0, 200));
  });

client.login(process.env.TOKEN);
