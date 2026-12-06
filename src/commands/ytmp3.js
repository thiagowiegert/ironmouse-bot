export default {
  description: 'Descarga el audio de YouTube', media: true,
  async execute(ctx) { const { executeYoutube } = await import('../youtube.js'); await executeYoutube(ctx, 'audio'); }
};
