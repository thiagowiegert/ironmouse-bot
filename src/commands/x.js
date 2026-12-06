export default {
  description: 'Descarga un video de X (Twitter)', media: true,
  async execute(ctx) {
    const { executeX } = await import('../x.js');
    await executeX(ctx);
  }
};
