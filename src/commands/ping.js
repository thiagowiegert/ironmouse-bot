import config from '../../config.js';
export default {
  description: 'comprobar conexión',
  async execute({ reply }) {
    await reply(`${config.botName} conectado ✅`);
  }
};
