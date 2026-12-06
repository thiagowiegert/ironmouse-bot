export default {
  description: 'Descarga un video de YouTube', media: true,
  async execute(ctx) { const { executeYoutube } = await import('../youtube.js'); await executeYoutube(ctx, 'video'); }
};
