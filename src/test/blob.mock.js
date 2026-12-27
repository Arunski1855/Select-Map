export const upload = async (name, file, _opts) => ({
  url: `https://stub-blob.private.vercel-storage.com/attachments/${name}`,
  pathname: `attachments/${Date.now()}_${name}`,
})
