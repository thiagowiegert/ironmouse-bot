export default {
  description: 'Descarga un video de TikTok', media: true,
  async execute(ctx) {
    const { executeTiktok } = await import('../tiktok.js');
    await executeTiktok(ctx);
  }
};
