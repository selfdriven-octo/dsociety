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

			// Case: 'mixed' (checked in the HTML, so untouched counts as mixed), 'lower' or 'upper'.
			// Reference numbers are always upper case.

			const lettercase = (reference ? 'upper' : (data.lettercase || 'mixed'));

			let length = parseInt(data.length);
			if (isNaN(length) || length < 1) {length = (reference ? 6 : 16)}

			// Base58-style: drop the look-alikes 0 O o, 1 I i l (and | with special characters).
			// Reference numbers stay upper case + digits; special characters apply to random text only.

			const letters =
			{
				upper: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
				lower: 'abcdefghijklmnopqrstuvwxyz',
				mixed: 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz'
			};

			let charset = (letters[lettercase] || letters.mixed) + '0123456789';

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
	},
	{
		name: 'dsociety-util-hash',
		code: function (param)
		{
			const data = eos.get(
			{
				scope: 'dsociety-util-hash'
			}) || {};

			// Each hash takes the UTF-8 bytes and resolves to lower-case hex.
			// SHA-2: Web Crypto (needs a secure https page).
			// SHA3-256: js-sha3 (/js/sha3.min.js). Not Keccak-256, which Ethereum uses.
			// BLAKE2b-256: blakejs (/js/blake2b.js), 32-byte output, as used for Cardano hashes.

			const subtleHex = function (name, bytes)
			{
				if (window.crypto == undefined || window.crypto.subtle == undefined)
				{
					return Promise.reject(new Error('SHA-2 hashing needs a secure (https) page.'));
				}

				return crypto.subtle.digest(name, bytes).then(function (hashBuffer)
				{
					return Array.from(new Uint8Array(hashBuffer)).map(function (byte)
					{
						return byte.toString(16).padStart(2, '0');
					}).join('');
				});
			};

			const algorithms =
			{
				sha256: {caption: 'SHA-256', hash: function (bytes) {return subtleHex('SHA-256', bytes)}},
				sha512: {caption: 'SHA-512', hash: function (bytes) {return subtleHex('SHA-512', bytes)}},
				sha3256: {caption: 'SHA3-256', hash: function (bytes) {return sha3_256(bytes)}},
				blake2b256: {caption: 'BLAKE2b-256', hash: function (bytes) {return blake2bHex(bytes, null, 32)}}
			};

			// SHA-256 is checked in the HTML, so untouched counts as SHA-256.

			const algorithm = (algorithms[data.algorithm] || algorithms.sha256);

			// The textarea has data-clean="disabled", so entityOS stores the text as typed (not URL-encoded).

			const text = (data.text == undefined ? '' : String(data.text));
			const bytes = new TextEncoder().encode(text);
			const truncate = parseInt(data.truncate);

			var utilView = eos.view();

			// Start from a resolved promise so a missing library is caught below, not thrown.

			Promise.resolve()
			.then(function ()
			{
				return algorithm.hash(bytes);
			})
			.then(function (hash)
			{
				const truncated = (!isNaN(truncate) && truncate > 0 && truncate < hash.length);
				const output = (truncated ? hash.substring(0, truncate) : hash);

				const caption = algorithm.caption + ' · ' +
					(truncated
						? 'truncated to ' + output.length + ' of ' + hash.length + ' hex characters (' + (output.length * 4) + ' bits)'
						: hash.length + ' hex characters (' + (hash.length * 4) + ' bits)');

				utilView.add(
				[
					'<div style="background-color:rgba(0,0,0,0.7); border-radius: 6px; padding:16px;" class="w-100 w-md-50 mt-2 mb-4">',
						'<div style="font-family: PT Mono, monospace; font-size: 1rem; color:#baadab; word-break: break-all;">',
							output,
						'</div>',
						'<div style="font-family: PT Mono, monospace; font-size: 0.75rem; color:#8a8197; margin-top:10px;">',
							_.escape(caption),
						'</div>',
					'</div>'
				]);

				utilView.render('#util-hash-view');
			})
			.catch(function (error)
			{
				utilView.add('<div class="mt-2 mb-4" style="color:var(--muted)">Could not hash: ' + _.escape(error.message) + '</div>');
				utilView.render('#util-hash-view');
			});
		}
	}
]);

$(function ()
{
	eos.invoke('util-init');
});
