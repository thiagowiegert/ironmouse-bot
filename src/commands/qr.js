export default {
  description: 'vincular un sub-bot por QR en privado',
  async execute(ctx) {
    const { requestSubbot } = await import('../subbot-request.js');
    await requestSubbot(ctx, 'qr');
  }
};
