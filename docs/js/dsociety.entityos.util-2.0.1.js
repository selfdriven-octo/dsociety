import { EntityOS } from '/js/entityos.module.class-1.0.0.js';

const eos = new EntityOS();

// dSOCIETY | LEARN-BY-EXAMPLE

// Getting a "foot-hold" on twith Self-Sovereign Identity (SSI) tech by creating a DID.

// Code is free to use.
// It is only provided as to aid learning .

eos.add(
[
	{
		name: 'util-init',
		code: function ()
		{
			console.log('We have an opportunity to descentralise & rehumanise our society.');
			console.log('https://dsociety.io\n\n')
		}
	},
	{
		name: 'dsociety-util-generate-random-text',
		code: function (param)
		{
			const data = eos.get(
			{
				scope: 'dsociety-util-generate-random-text'
			}) || {};

			// Switches only store a value once clicked: '1' = on, '' = off, undefined = untouched.
			// "Exclude Look-alikes" is checked in the HTML, so untouched counts as on.

			const reference = (data.reference == 1);
			const special = (data.special == 1);
			const unambiguous = (data.unambiguous == undefined || data.unambiguous == 1);

			let length = parseInt(data.length);
			if (isNaN(length) || length < 1) {length = (reference ? 6 : 16)}

			// Base58-style: drop the look-alikes 0 O o, 1 I i l (and | with special characters).
			// Reference numbers stay upper case + digits; special characters apply to random text only.

			let charset = (reference
				? 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'
				: 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789');

			if (special && !reference)
			{
				charset += '!@#$%^&*()_+~`|}{[]:;?><,./-=';
			}

			if (unambiguous)
			{
				charset = charset.replace(/[0Oo1Iil|]/g, '');
			}

			// Pass the charset (not referenceNumber) so both modes use crypto.getRandomValues.

			const generatedText = eos.invoke('util-generate-random-text', {charset: charset, length: length});

			var utilView = eos.view();

			utilView.add(
			[
				'<div style="background-color:rgba(0,0,0,0.7); border-radius: 6px; padding:16px;" class="w-100 w-md-50 mt-2 mb-4">',
					'<div style="font-family: PT Mono, monospace; font-size: 1rem; color:#baadab; word-break: break-all;">',
						_.escape(generatedText),
					'</div>',
					
                '</div>'
			]);

			utilView.render('#util-view')
		}
	}
]);

$(function ()
{
	eos.invoke('util-init');
});
