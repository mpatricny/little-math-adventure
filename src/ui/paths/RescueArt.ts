// Vite fingerprints the files and includes them in the offline graph. Loading
// this table does not decode a portrait or fetch a texture over the network.
// The isolated expedition embeds only the residents of the selected chapter.
export const rescueArt = import.meta.glob<string>('./art/rescue/*.webp', {
    query: '?url', import: 'default', eager: true,
});
