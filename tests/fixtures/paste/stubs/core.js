// Stand-ins for the core modules the plugin's modules import, so the harness runs outside Moodle.
export default {create: () => Promise.reject(new Error('No modals in the harness'))};
export const getStrings = (requests) => Promise.resolve(requests.map((request) => `${request.key}: ${JSON.stringify(request.param)}`));
export const add = () => Promise.resolve();
