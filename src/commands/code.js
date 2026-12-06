export default {
  description: 'vincular un sub-bot por código: #code número',
  async execute(ctx) {
    const { requestSubbot } = await import('../subbot-request.js');
    await requestSubbot(ctx, 'code');
  }
};
