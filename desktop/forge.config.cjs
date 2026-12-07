module.exports = {
    packagerConfig: {
        asar: true,
        ignore: [
            /^\/src($|\/)/,
            /^\/tests($|\/)/,
            /^\/docs($|\/)/,
            /^\/scripts($|\/)/,
            /^\/\.git($|\/)/,
            /^\/out($|\/)/,
            /^\/release-candidate($|\/)/,
            /^\/[^/]+\.cmd$/,
        ],
    },
    makers: [{ name: '@electron-forge/maker-zip', platforms: ['win32'] }],
};
