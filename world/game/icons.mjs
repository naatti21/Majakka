// Majakka's own icon set: solid 24-unit shapes, drawn for this game. `icon(name)` returns SVG text.
const P={
 beacon:'M10 3h4l1 4H9zM8.6 8h6.8l-.4 2H9zM9.2 11h5.6L17 21H7zM2 5l5 .8v1.4L2 6.5zM22 5l-5 .8v1.4l5-.7z',
 kaiku:'M5 3l4 4.2a9 9 0 0 1 6 0L19 3l1 8.5C20 17 16.5 21 12 21s-8-4-8-9.500zM8.300 11.200a1.300 1.500 0 1 0 .01 0zM15.700 11.200a1.300 1.500 0 1 0 .01 0zM10.500 16.200h3L12 18z',
 gear:'M8 6V5a4 4 0 0 1 8 0v1h2l2 13a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2L6 6zm2 0h4V5a2 2 0 0 0-4 0zm-1.500 5v4h7v-4z',
 talent:'M12 2a3 3 0 0 1 1 5.800V10h4a2 2 0 0 1 2 2v2.200a3 3 0 1 1-2 0V12h-4v2.200a3 3 0 1 1-2 0V12H7v2.200a3 3 0 1 1-2 0V12a2 2 0 0 1 2-2h4V7.800A3 3 0 0 1 12 2z',
 link:'M5 8a3 3 0 1 1 2.900 3.700l1.300 2.300h5.600l1.300-2.300A3 3 0 1 1 18 13l-1.400 2.500A3 3 0 1 1 14 18h-4a3 3 0 1 1-2.600-2.500L6 13a3 3 0 0 1-1-5z',
 map:'M3 5l6-2 6 2 6-2v16l-6 2-6-2-6 2zm6 0v12l1.500.5V5.500zm6 1.500V19l1.500-.5V6z',
 lumen:'M12 1l2.300 7.200L21.500 9l-5.800 4.300L18 21l-6-4.500L6 21l2.300-7.700L2.500 9l7.200-.8z',
 shard:'M12 1l5 7-5 15L7 8zM5.500 9.500L10 21 2 12zM18.500 9.500L14 21l8-9z',
 flare:'M12 7a5 5 0 1 1-.01 0zM11 1h2v4h-2zM11 19h2v4h-2zM1 11h4v2H1zM19 11h4v2h-4zM4 5.400L5.400 4l2.800 2.800-1.400 1.400zM15.800 17.200l1.400-1.400 2.800 2.800-1.400 1.400zM4 18.600l2.800-2.800 1.400 1.400L5.400 20zM15.800 6.800L18.600 4 20 5.400l-2.800 2.800z',
 pierce:'M22 2l-3 10-2.300-2.300-9 9L9 20l-2 2-5-5 2-2 1.300 1.300 9-9L12 5z',
 veil:'M12 1l9 3.500v7C21 17 17 21 12 23c-5-2-9-6-9-11.500v-7zm0 3.200L6 6.600v5c0 3.700 2.500 6.500 6 8.200z',
 burst:'M12 0l2.200 6.700L20.500 3.500l-3.200 6.300L24 12l-6.700 2.200 3.200 6.300-6.300-3.200L12 24l-2.200-6.700-6.300 3.200 3.200-6.300L0 12l6.700-2.200L3.500 3.500l6.300 3.200z',
 lash:'M14 1L4 14h6l-2 9L20 9h-7z',
 shroud:'M7 18a5 5 0 0 1-.500-10A6 6 0 0 1 18 7.500 5.300 5.300 0 0 1 17.500 18zM4 20h13v2H4zM9 23h10v1H9z',
 drain:'M12 22C5 16 2 12.500 2 8.500A5.200 5.200 0 0 1 12 6a5.200 5.200 0 0 1 10 2.500C22 12.500 19 16 12 22zM12 9l-3 4h2v4h2v-4h2z',
 hush:'M10 3a9 9 0 1 0 11 11A7.500 7.500 0 0 1 10 3zM15 3h6v1.600L17.600 8H21v2h-6V8.400L18.400 5H15z',
 lance:'M12 0l3 6v9l4 3-4 1v2l-3 3-3-3v-2l-4-1 4-3V6z',
 mend:'M12 21C5 15.500 2 12 2 8.200A5.200 5.200 0 0 1 12 6a5.200 5.200 0 0 1 10 2.200C22 12 19 15.500 12 21zM10.800 8v2.800H8v2.400h2.800V16h2.400v-2.800H16v-2.400h-2.800V8z',
 guard:'M12 1l9 3.500v7C21 17 17 21 12 23c-5-2-9-6-9-11.500v-7zM7 11l4 4 6-7-1.500-1.300L11 12l-2.500-2.500z',
 lantern:'M10 1h4a3 3 0 0 1 3 3h-2a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1H7a3 3 0 0 1 3-3zM6 5h12v2H6zM7 8h10l1 10H6zM5 19h14v3H5zM12 9.500c2 2 2.600 3.200 2.600 4.500a2.600 2.600 0 0 1-5.200 0c0-1.300.6-2.500 2.600-4.500z',
 cloak:'M12 1a4 4 0 0 1 4 4c3 2 5 8 5 17-3 1-5 1-7 0l-2-9-2 9c-2 1-4 1-7 0C3 13 5 7 8 5a4 4 0 0 1 4-4zm0 2.500A1.800 1.800 0 0 0 10.200 5L12 7l1.800-2A1.800 1.800 0 0 0 12 3.500z',
 charm:'M11 1h2v3.100a8.500 8.500 0 1 1-2 0zM12 6a6.500 6.500 0 1 0 .01 0zm3.500 3L13.500 14 8.500 16l2-5z',
 pack:'M6 9a2 2.600 0 1 1 .01 0zM10 6a2 2.600 0 1 1 .01 0zM14 6a2 2.600 0 1 1 .01 0zM18 9a2 2.600 0 1 1 .01 0zM12 10c4 0 7 4.500 7 7.500S16 21 12 20c-4 1-7 .5-7-2.500S8 10 12 10z',
 eye:'M12 5c5 0 9 4 11 7-2 3-6 7-11 7S3 15 1 12c2-3 6-7 11-7zm0 2.500a4.500 4.500 0 1 0 .01 0zM12 10a2 2 0 1 1-.01 0z',
 wave:'M12 9.500a2.500 2.500 0 1 1-.01 0zM7 7l1.500 1.500a5 5 0 0 0 0 7L7 17a7 7 0 0 1 0-10zM17 7a7 7 0 0 1 0 10l-1.500-1.500a5 5 0 0 0 0-7zM3.800 3.800l1.400 1.400a9.600 9.600 0 0 0 0 13.600l-1.400 1.400a11.600 11.600 0 0 1 0-16.400zM20.200 3.800a11.600 11.600 0 0 1 0 16.400l-1.400-1.400a9.600 9.600 0 0 0 0-13.600z',
 book:'M4 3a3 3 0 0 1 3-2h13v17H7a1.500 1.500 0 0 0 0 3h13v2H7a3 3 0 0 1-3-3zm5 3v2h8V6zm0 4v2h6v-2z',
 road:'M9 2h2v4h2V2h2l6 20h-7v-5h-4v5H3zM11 9v4h2V9z',
 up:'M12 2l9 10h-5v4H8v-4H3zM8 18h8v3H8z',
 tick:'M9.500 19L2.500 12l2.300-2.300 4.700 4.700L19.200 4.700 21.500 7z',
 lock:'M7 10V7a5 5 0 0 1 10 0v3h2v12H5V10zm2.500 0h5V7a2.500 2.500 0 0 0-5 0z',
 star:'M12 1.500l3.200 6.900 7.300.9-5.400 5.100 1.400 7.400-6.500-3.700-6.500 3.700 1.400-7.400L1.500 9.300l7.300-.9z',
 back:'M10 4v5c8 0 12 4 12 11-3-4-6-5-12-5v5l-9-8z'
};
const cut=new Set(['beacon','kaiku','gear','map','lantern','veil','guard','drain','mend','cloak','charm','eye','book','road','lock','wave','link','talent']);
export const ICONS=Object.freeze(Object.keys(P));
export const icon=name=>`<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor"${cut.has(name)?' fill-rule="evenodd"':''} d="${P[name]??P.star}"/></svg>`;
export const TALENT_ICON=Object.freeze({gloomcraft:'lantern',warding:'veil',riposte:'back',sunlance:'lance',bulwark:'guard',quickfuse:'lash',whitefire:'flare',afterglow:'mend',elements:'eye',secondwind:'up',dawnbreaker:'burst',
 bonding:'kaiku',pack:'pack',kinship:'road',mend:'mend',restless:'lash',mentor:'up',warmhands:'drain',drill:'pierce',thrift:'shard',harmony:'link',onepack:'pack',
 tracking:'eye',weaving:'link',stillness:'hush',hush:'hush',veilcraft:'wave',lucky:'star',wellspring:'lumen',chronicle:'book',network:'talent',lighthouse:'beacon'});
