import policy from './policy.json' with { type: 'json' };

export const termsFeed = `<!-- Privacy Consent by TermsFeed (https://www.termsfeed.com) -->
<script type="text/javascript" src="https://cdn.termsfeedtag.com/plugins/pc/v1/f9d83158a21a4700847bc7f5756f3c9c/plugin.js" async></script>
<!-- End Privacy Consent by TermsFeed (https://www.termsfeed.com) -->`;

export const privacyLink = `<a href="${policy.url}" style="color:inherit;text-decoration:underline" target="_blank" rel="noopener noreferrer">Privacy Policy</a>`;
export const privacyFooter = `<footer style="margin-top:1rem;text-align:center;font-size:14px">${privacyLink}</footer>`;
