export default {
  description: 'Descarga imágenes y videos de Instagram', media: true,
  async execute(ctx) {
    const { executeInstagram } = await import('../instagram.js');
    await executeInstagram(ctx);
  }
};
