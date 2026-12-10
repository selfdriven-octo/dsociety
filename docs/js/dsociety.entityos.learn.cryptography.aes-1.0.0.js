import { EntityOS } from '/js/entityos.module.class-1.0.0.js';

const eos = new EntityOS();

// dSOCIETY | LEARN-BY-EXAMPLE

// Getting a "foot-hold" on AES, the Advanced Encryption Standard (FIPS 197):
// the symmetric cipher behind TLS 1.3, Wi-Fi, disk encryption and DIDComm messages.

// Steps 1 to 4 use AES as written out in this file, one small function for each part of the standard,
// so every round can be shown. Step 2 checks the result against the browser's own AES (Web Crypto).
// Steps 5 and 6 use Web Crypto's AES-GCM, as a real application would.

// The state is 16 bytes, kept in the order AES reads them: byte i sits in row (i mod 4), column (i div 4).

// Code is free to use.
// It is only provided as to aid learning.

const aesSize =
{
	128: { bytes: 16, rounds: 10 },
	256: { bytes: 32, rounds: 14 }
};

const aesStyle =
{
	panel: 'background-color:rgba(0,0,0,0.7); border-radius: 6px; padding:16px;',
	label: 'color:#e8d5cf;',
	value: 'font-family: PT Mono, monospace; font-size: 1rem; color:#baadab; word-break: normal; overflow-wrap: anywhere;',
	pass: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>',
	fail: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>',
	previous: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>',
	next: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>'
};

const aesColour =
{
	// The picture in step 4: the dSociety mark, one palette index (0 to 7) per pixel
	picture: ['#fffaf3', '#f0c870', '#e8732a', '#c04068', '#6858b0', '#4a90b8', '#8ab0c8', '#ffffff'],
	on: '#ffa868',
	off: 'rgba(255,255,255,.10)',
	half: 'rgba(255,255,255,.4)',
	text: 'rgba(255,255,255,.62)'
};

const aesOperation =
{
	input: { name: 'Input', sign: '' },
	addroundkey: { name: 'AddRoundKey', sign: '⊕' },
	subbytes: { name: 'SubBytes', sign: 'S' },
	shiftrows: { name: 'ShiftRows', sign: '←' },
	mixcolumns: { name: 'MixColumns', sign: '×' }
};

// What the visitor has set so far. Each step reads it; eos keeps a copy (scope: learn-cryptography-aes).

const aesState =
{
	keysize: 128,
	key: undefined,			// 16 or 32 random bytes
	message: 'dSociety: decentralise & rehumanise',
	stage: 0,				// step 2: 0 is the input block, the last is the ciphertext
	follow: 0,				// step 2: the plaintext byte whose spread is shown
	flip: 7,				// step 3: the plaintext bit to flip (bit 7 is the lowest bit of byte 0)
	aad: 'dsociety.io',
	tamper: 12,				// step 5: the byte of nonce ‖ ciphertext ‖ tag to change (12 is the first ciphertext byte)
	message1: undefined,
	message2: 'Meet at the community hub at 6pm',
	gcm: undefined			// step 5: { nonce, ciphertext, tag }
};

let aesRoundKeys;			// k0 ... kNr from the key schedule
let aesTrace;				// every stage of block 1 through AES

// Each asynchronous update gets a number, so a slow answer cannot overwrite a newer one

const aesRun = { check: 0, picture: 0, gcm: 0, tamper: 0, reuse: 0 };

eos.add(
[
	{
		name: 'learn-cryptography-aes-key',
		code: function ()
		{
			console.log('Step 1 | The key and the blocks.');

			aesState.keysize = Number(eos.get(
			{
				scope: 'learn-cryptography-aes',
				context: 'keysize',
				valueDefault: '128'
			}));

			if (aesSize[aesState.keysize] == undefined) {aesState.keysize = 128}

			// A real application would use crypto.subtle.generateKey with extractable: false,
			// so the key bytes never reach page script. They are shown here to learn from.

			aesState.key = crypto.getRandomValues(new Uint8Array(aesSize[aesState.keysize].bytes));
			aesState.gcm = undefined;
			aesState.stage = 0;

			learnAESPrepare();
			learnAESStateSave();

			const size = aesSize[aesState.keysize];
			const learnAESView = eos.view();

			learnAESView.add(
			[
				'<div style="', aesStyle.panel, '" class="w-md-100 mt-2 mb-4" data-aes-step="key">',
					'<h4 class="fw-bold mb-3 mt-1">Step 1 | The Key and the Blocks</h4>',
					'<div class="aes-row">',
						'<div class="aes-viz">',
							'<figure class="aes-fig">',
								'<figcaption>Block 1, as the state</figcaption>',
								'<div data-role="state"></div>',
							'</figure>',
							'<div class="aes-caption">AES reads 16 bytes at a time, column by column: bytes 0 to 3 fill the first column.</div>',
						'</div>',
						'<div class="aes-text">',
							'<div class="" style="', aesStyle.label, '">AES-', aesState.keysize, ' key: ', size.bytes, ' random bytes from your browser</div>',
							'<div style="', aesStyle.value, '" class="mb-1">', learnAESHex(aesState.key, 4), '</div>',
							'<div class="" style="', aesStyle.label, '">How many keys there are</div>',
							'<div style="', aesStyle.value, '" class="mb-1">',
								(aesState.keysize == 128 ? '2<sup>128</sup> ≈ 3.4 × 10<sup>38</sup>' : '2<sup>256</sup> ≈ 1.2 × 10<sup>77</sup>'),
								'. Trying them all is out of reach. The one key both encrypts and decrypts: there is no public half.',
							'</div>',
							'<div class="" style="', aesStyle.label, '">Rounds</div>',
							'<div style="', aesStyle.value, '" class="mb-1">',
								size.rounds, ' for a ', aesState.keysize, '-bit key (10 for 128, 12 for 192, 14 for 256). Every key size uses 16-byte blocks.',
							'</div>',
							'<div class="" style="', aesStyle.label, '">Round keys k₀ to k', learnAESSub(size.rounds), ', from the key schedule</div>',
							'<div style="', aesStyle.value, '" class="mb-1 aes-keys">', learnAESRoundKeyList(), '</div>',
							'<div class="" style="', aesStyle.label, '">Message</div>',
							'<input type="text" class="form-control mb-1" data-aes-input="message" aria-label="Message" value="', learnAESEscape(aesState.message), '">',
							'<div class="" style="', aesStyle.label, '">As bytes (UTF-8)</div>',
							'<div style="', aesStyle.value, '" class="mb-1" data-role="bytes"></div>',
							'<div class="" style="', aesStyle.label, '">In 16-byte blocks</div>',
							'<div style="', aesStyle.value, '" class="mb-1" data-role="blocks"></div>',
						'</div>',
					'</div>',
				'</div>',
				'<button type="button" class="btn btn-sm btn-outline-primary text-light entityos-click mb-2"',
					' data-controller="learn-cryptography-aes-rounds" style="width: 200px;">',
					'Run the Rounds',
				'</button>',
				'<div id="learn-cryptography-aes-rounds-view"></div>'
			]);

			learnAESView.render('#learn-cryptography-aes-view');

			learnAESKeyUpdate();
		}
	},
	{
		name: 'learn-cryptography-aes-rounds',
		code: function ()
		{
			console.log('Step 2 | Block 1, round by round.');

			if (aesTrace == undefined) {return}

			const rounds = aesRoundKeys.length - 1;
			const learnAESRoundsView = eos.view();

			learnAESRoundsView.add(
			[
				'<div style="', aesStyle.panel, '" class="w-md-100 mt-2 mb-4" data-aes-step="rounds">',
					'<h4 class="fw-bold mb-3 mt-1">Step 2 | Inside AES, Round by Round</h4>',
					'<div class="aes-row">',
						'<div class="aes-viz">',
							'<div class="aes-grids">',
								'<figure class="aes-fig"><figcaption>Before</figcaption><div data-role="before"></div></figure>',
								'<div class="aes-sign" data-role="sign" aria-hidden="true"></div>',
								'<figure class="aes-fig"><figcaption>After</figcaption><div data-role="after"></div></figure>',
								'<figure class="aes-fig"><figcaption data-role="key-name">Round key</figcaption><div data-role="key"></div></figure>',
							'</div>',
							'<div class="aes-ctl">',
								'<button type="button" class="aes-nav" data-aes-move="-1" aria-label="Previous stage">', aesStyle.previous, '</button>',
								'<input type="range" min="0" max="', (aesTrace.length - 1), '" step="1" value="', aesState.stage, '" data-aes-input="stage" aria-label="Stage">',
								'<button type="button" class="aes-nav" data-aes-move="1" aria-label="Next stage">', aesStyle.next, '</button>',
								'<output data-role="stage-count"></output>',
							'</div>',
							'<div class="aes-caption">Orange: the bytes this stage changed. Blue dot: the bytes that now depend on the plaintext byte you follow.</div>',
						'</div>',
						'<div class="aes-text">',
							'<div class="" style="', aesStyle.label, '">Stage</div>',
							'<div style="', aesStyle.value, '" class="mb-1" data-role="stage-name"></div>',
							'<div class="" style="', aesStyle.label, '">What happens</div>',
							'<div style="', aesStyle.value, '" class="mb-1" data-role="stage-what"></div>',
							'<div class="" style="', aesStyle.label, '">Here</div>',
							'<div style="', aesStyle.value, '" class="mb-1" data-role="stage-example"></div>',
							'<div class="" style="', aesStyle.label, '">Follow plaintext byte</div>',
							'<div class="aes-ctl">',
								'<input type="range" min="0" max="15" step="1" value="', aesState.follow, '" data-aes-input="follow" aria-label="Plaintext byte to follow">',
								'<output data-role="follow"></output>',
							'</div>',
							'<div style="', aesStyle.value, '" class="mb-1" data-role="spread"></div>',
							'<div class="" style="', aesStyle.label, '">Each round</div>',
							'<div style="', aesStyle.value, '" class="mb-1">',
								'SubBytes, ShiftRows, MixColumns, AddRoundKey. Round 0 is AddRoundKey alone, and the last round (', rounds, ') has no MixColumns. ',
								'Decryption runs the inverse steps in reverse order.',
							'</div>',
							'<div class="" style="', aesStyle.label, '">Check against your browser</div>',
							'<div style="', aesStyle.value, '" class="mb-1" data-role="check">Asking Web Crypto…</div>',
						'</div>',
					'</div>',
				'</div>',
				'<button type="button" class="btn btn-sm btn-outline-primary text-light entityos-click mb-2"',
					' data-controller="learn-cryptography-aes-avalanche" style="width: 200px;">',
					'Flip One Bit',
				'</button>',
				'<div id="learn-cryptography-aes-avalanche-view"></div>'
			]);

			learnAESRoundsView.render('#learn-cryptography-aes-rounds-view');

			learnAESRoundsUpdate();
			learnAESCheck();
		}
	},
	{
		name: 'learn-cryptography-aes-avalanche',
		code: function ()
		{
			console.log('Step 3 | Flip one bit.');

			if (aesTrace == undefined) {return}

			const learnAESAvalancheView = eos.view();

			learnAESAvalancheView.add(
			[
				'<div style="', aesStyle.panel, '" class="w-md-100 mt-2 mb-4" data-aes-step="avalanche">',
					'<h4 class="fw-bold mb-3 mt-1">Step 3 | Flip One Bit</h4>',
					'<div class="aes-row">',
						'<div class="aes-viz">',
							'<div data-role="bits"></div>',
							'<div class="aes-caption">The 128 bits of the ciphertext. Orange: the bits that changed.</div>',
							'<div data-role="bars" class="mt-3"></div>',
							'<div class="aes-caption">Bits that differ after each round. The dashed line is half, 64.</div>',
						'</div>',
						'<div class="aes-text">',
							'<div class="" style="', aesStyle.label, '">Flip one bit of block 1</div>',
							'<div class="aes-ctl">',
								'<input type="range" min="0" max="127" step="1" value="', aesState.flip, '" data-aes-input="flip" aria-label="Bit to flip">',
								'<output data-role="flip"></output>',
							'</div>',
							'<div class="" style="', aesStyle.label, '">Block 1</div>',
							'<div style="', aesStyle.value, '" class="mb-1" data-role="plain-a"></div>',
							'<div class="" style="', aesStyle.label, '">Block 1 with the bit flipped</div>',
							'<div style="', aesStyle.value, '" class="mb-1" data-role="plain-b"></div>',
							'<div class="" style="', aesStyle.label, '">Ciphertext</div>',
							'<div style="', aesStyle.value, '" class="mb-1" data-role="cipher-a"></div>',
							'<div class="" style="', aesStyle.label, '">Ciphertext with the bit flipped</div>',
							'<div style="', aesStyle.value, '" class="mb-1" data-role="cipher-b"></div>',
							'<div class="" style="', aesStyle.label, '">Bits that differ</div>',
							'<div style="', aesStyle.value, '" class="mb-1" data-role="count"></div>',
							'<div class="" style="', aesStyle.label, '">The avalanche effect</div>',
							'<div style="', aesStyle.value, '" class="mb-1">',
								'Any change to the input changes about half of the output bits, and which half cannot be predicted. ',
								'After two rounds every byte depends on every plaintext byte. ',
								'So the ciphertext tells an attacker nothing about how close two messages are.',
							'</div>',
						'</div>',
					'</div>',
				'</div>',
				'<button type="button" class="btn btn-sm btn-outline-primary text-light entityos-click mb-2"',
					' data-controller="learn-cryptography-aes-modes" style="width: 200px;">',
					'Encrypt a Picture',
				'</button>',
				'<div id="learn-cryptography-aes-modes-view"></div>'
			]);

			learnAESAvalancheView.render('#learn-cryptography-aes-avalanche-view');

			learnAESAvalancheUpdate();
		}
	},
	{
		name: 'learn-cryptography-aes-modes',
		code: function ()
		{
			console.log('Step 4 | Modes: one block at a time is not enough.');

			if (aesRoundKeys == undefined) {return}

			const picture = learnAESPicture();
			const ecb = learnAESEncryptECB(picture);
			const learnAESModesView = eos.view();

			learnAESModesView.add(
			[
				'<div style="', aesStyle.panel, '" class="w-md-100 mt-2 mb-4" data-aes-step="modes">',
					'<h4 class="fw-bold mb-3 mt-1">Step 4 | Why the Mode Matters</h4>',
					'<div class="aes-pics">',
						'<figure>',
							'<canvas data-role="picture" width="64" height="64" role="img" aria-label="The dSociety mark, 64 by 64 pixels"></canvas>',
							'<figcaption><b>Picture</b>', learnAESDistinct(picture), ' different blocks of 256</figcaption>',
						'</figure>',
						'<figure>',
							'<canvas data-role="ecb" width="64" height="64" role="img" aria-label="The picture encrypted with ECB: its outline still shows"></canvas>',
							'<figcaption><b>ECB</b>', learnAESDistinct(ecb), ' different blocks of 256</figcaption>',
						'</figure>',
						'<figure>',
							'<canvas data-role="gcm" width="64" height="64" role="img" aria-label="The picture encrypted with GCM: noise"></canvas>',
							'<figcaption><b>GCM</b><span data-role="gcm-count">…</span></figcaption>',
						'</figure>',
					'</div>',
					'<div class="aes-text mt-3">',
						'<div class="" style="', aesStyle.label, '">A picture as bytes</div>',
						'<div style="', aesStyle.value, '" class="mb-1">',
							'64 × 64 pixels, one byte each: 4,096 bytes, or 256 blocks of 16 pixels in a row. ',
							'Each ciphertext block is drawn in one colour, made from its first three bytes, so equal blocks get equal colours.',
						'</div>',
						'<div class="" style="', aesStyle.label, '">ECB: each block encrypted on its own</div>',
						'<div style="', aesStyle.value, '" class="mb-1">',
							'The same block and key always give the same ciphertext. The picture has only ', learnAESDistinct(picture), ' different blocks, ',
							'so its ECB version has ', learnAESDistinct(ecb), ', and the outline shows through without the key. ',
							'Web Crypto does not offer ECB at all; this one uses the AES from step 2.',
						'</div>',
						'<div class="" style="', aesStyle.label, '">GCM: a counter, plus a tag</div>',
						'<div style="', aesStyle.value, '" class="mb-1">',
							'AES encrypts a counter that is different for every block, and the result is XORed with the data. ',
							'No two blocks share a keystream, so nothing repeats, and a 16-byte tag proves nothing was changed (next step).',
						'</div>',
						'<div class="" style="', aesStyle.label, '">The rule</div>',
						'<div style="', aesStyle.value, '" class="mb-1">',
							'AES is the building block. Use it through an authenticated mode such as GCM, never ECB.',
						'</div>',
					'</div>',
				'</div>',
				'<button type="button" class="btn btn-sm btn-outline-primary text-light entityos-click mb-2"',
					' data-controller="learn-cryptography-aes-gcm" style="width: 200px;">',
					'Encrypt with AES-GCM',
				'</button>',
				'<div id="learn-cryptography-aes-gcm-view"></div>'
			]);

			learnAESModesView.render('#learn-cryptography-aes-modes-view');

			const root = document.querySelector('[data-aes-step="modes"]');

			learnAESPaint(root.querySelector('[data-role="picture"]'), picture);
			learnAESPaintBlocks(root.querySelector('[data-role="ecb"]'), ecb);

			const run = ++aesRun.picture;

			learnAESImportKey('AES-GCM', ['encrypt'])
			.then(function (key)
			{
				return crypto.subtle.encrypt({ name: 'AES-GCM', iv: crypto.getRandomValues(new Uint8Array(12)) }, key, picture);
			})
			.then(function (sealed)
			{
				if (run != aesRun.picture) {return}

				const gcm = new Uint8Array(sealed).slice(0, picture.length);

				learnAESPaintBlocks(root.querySelector('[data-role="gcm"]'), gcm);
				learnAESFill(root, 'gcm-count', learnAESDistinct(gcm) + ' different blocks of 256');
			})
			.catch(function (error)
			{
				learnAESFill(root, 'gcm-count', learnAESProblem(error));
			});
		}
	},
	{
		name: 'learn-cryptography-aes-gcm',
		code: function ()
		{
			console.log('Step 5 | Encrypt, tamper and decrypt with AES-GCM.');

			if (aesState.key == undefined) {return}

			const learnAESGCMView = eos.view();

			learnAESGCMView.add(
			[
				'<div style="', aesStyle.panel, '" class="w-md-100 mt-2 mb-4" data-aes-step="gcm">',
					'<h4 class="fw-bold mb-3 mt-1">Step 5 | Encrypt, Tamper, Decrypt (AES-GCM)</h4>',
					'<div class="aes-text">',
						'<div class="" style="', aesStyle.label, '">Message</div>',
						'<div style="', aesStyle.value, '" class="mb-1">“', learnAESEscape(aesState.message), '”</div>',
						'<div class="" style="', aesStyle.label, '">Additional data: checked by the tag, sent in the clear</div>',
						'<input type="text" class="form-control mb-1" data-aes-input="aad" aria-label="Additional data" value="', learnAESEscape(aesState.aad), '">',
						'<div class="" style="', aesStyle.label, '">Nonce: 12 random bytes, new for every message</div>',
						'<div style="', aesStyle.value, '" class="mb-1" data-role="nonce">…</div>',
						'<div class="" style="', aesStyle.label, '">Ciphertext: the same length as the message</div>',
						'<div style="', aesStyle.value, '" class="mb-1" data-role="ciphertext">…</div>',
						'<div class="" style="', aesStyle.label, '">Tag: 16 bytes</div>',
						'<div style="', aesStyle.value, '" class="mb-1" data-role="tag">…</div>',
						'<div class="" style="', aesStyle.label, '">What is sent: nonce ‖ ciphertext ‖ tag</div>',
						'<div class="aes-pk mb-1" data-role="packet">…</div>',
						'<div class="aes-legend"><span><i class="aes-sw-n"></i>Nonce</span><span><i class="aes-sw-c"></i>Ciphertext</span><span><i class="aes-sw-t"></i>Tag</span><span><i class="aes-sw-x"></i>Changed byte</span></div>',
						'<div class="" style="', aesStyle.label, '">Tamper: flip the lowest bit of one byte of what is sent</div>',
						'<div class="aes-ctl">',
							'<input type="range" min="0" max="1" step="1" value="', aesState.tamper, '" data-aes-input="tamper" aria-label="Byte to change">',
							'<output data-role="tamper"></output>',
						'</div>',
						'<div style="', aesStyle.value, '" class="mb-1" data-role="tamper-what"></div>',
						'<div class="" style="', aesStyle.label, '">Received as sent</div>',
						'<div style="', aesStyle.value, '" class="mb-1" data-role="as-sent">…</div>',
						'<div class="" style="', aesStyle.label, '">Received with the changed byte</div>',
						'<div style="', aesStyle.value, '" class="mb-1" data-role="changed">…</div>',
						'<div class="" style="', aesStyle.label, '">The same bytes through counter mode alone, with no tag</div>',
						'<div style="', aesStyle.value, '" class="mb-1" data-role="no-tag">…</div>',
					'</div>',
				'</div>',
				'<button type="button" class="btn btn-sm btn-outline-primary text-light entityos-click mb-2"',
					' data-controller="learn-cryptography-aes-reuse" style="width: 200px;">',
					'Reuse the Nonce',
				'</button>',
				'<div id="learn-cryptography-aes-reuse-view"></div>'
			]);

			learnAESGCMView.render('#learn-cryptography-aes-gcm-view');

			learnAESGCMEncrypt();
		}
	},
	{
		name: 'learn-cryptography-aes-reuse',
		code: function ()
		{
			console.log('Step 6 | Never reuse a nonce.');

			if (aesState.gcm == undefined) {return}

			if (aesState.message1 == undefined) {aesState.message1 = aesState.message}

			const learnAESReuseView = eos.view();

			learnAESReuseView.add(
			[
				'<div style="', aesStyle.panel, '" class="w-md-100 mt-2 mb-4" data-aes-step="reuse">',
					'<h4 class="fw-bold mb-3 mt-1">Step 6 | Never Reuse a Nonce</h4>',
					'<div class="aes-text">',
						'<div class="" style="', aesStyle.label, '">The mistake</div>',
						'<div style="', aesStyle.value, '" class="mb-1">',
							'Two messages, the same key, and the nonce from step 5 used again.',
						'</div>',
						'<div class="" style="', aesStyle.label, '">Message 1: one the attacker knows or can guess</div>',
						'<input type="text" class="form-control mb-1" data-aes-input="message1" aria-label="Message 1" value="', learnAESEscape(aesState.message1), '">',
						'<div class="" style="', aesStyle.label, '">Message 2: the secret</div>',
						'<input type="text" class="form-control mb-1" data-aes-input="message2" aria-label="Message 2" value="', learnAESEscape(aesState.message2), '">',
						'<div class="" style="', aesStyle.label, '">Ciphertext 1</div>',
						'<div style="', aesStyle.value, '" class="mb-1" data-role="c1">…</div>',
						'<div class="" style="', aesStyle.label, '">Ciphertext 2</div>',
						'<div style="', aesStyle.value, '" class="mb-1" data-role="c2">…</div>',
						'<div class="" style="', aesStyle.label, '">Ciphertext 1 ⊕ ciphertext 2</div>',
						'<div style="', aesStyle.value, '" class="mb-1" data-role="cx">…</div>',
						'<div class="" style="', aesStyle.label, '">Message 1 ⊕ message 2</div>',
						'<div style="', aesStyle.value, '" class="mb-1" data-role="px">…</div>',
						'<div class="" style="', aesStyle.label, '">Why they match</div>',
						'<div style="', aesStyle.value, '" class="mb-1">',
							'GCM encrypts with a keystream: AES(key, nonce ‖ counter), XORed with the message. ',
							'The same key and nonce give the same keystream, and XORing the two ciphertexts cancels it out.',
						'</div>',
						'<div class="" style="', aesStyle.label, '">The attacker computes ciphertext 1 ⊕ ciphertext 2 ⊕ message 1</div>',
						'<div style="', aesStyle.value, '" class="mb-1" data-role="recovered">…</div>',
						'<div class="" style="', aesStyle.label, '">And the tags fail too</div>',
						'<div style="', aesStyle.value, '" class="mb-1">',
							'With two tags under one nonce, an attacker can solve for GCM\'s authentication key and forge new messages that pass the tag check.',
						'</div>',
						'<div class="" style="', aesStyle.label, '">How to avoid it</div>',
						'<div style="', aesStyle.value, '" class="mb-1">',
							'A new 12-byte random nonce for every message, as in step 5, and no more than 2<sup>32</sup> messages per key that way (NIST SP 800-38D). ',
							'Or a counter that never repeats, or AES-GCM-SIV (RFC 8452), where a repeated nonce only shows whether the same message was sent twice.',
						'</div>',
					'</div>',
				'</div>'
			]);

			learnAESReuseView.render('#learn-cryptography-aes-reuse-view');

			learnAESReuseUpdate();
		}
	}
]);

// STATE

function learnAESStateSave()
{
	eos.set(
	{
		scope: 'learn-cryptography-aes',
		context: 'state',
		value:
		{
			keysize: aesState.keysize,
			key: (aesState.key == undefined ? undefined : learnAESHex(aesState.key)),
			message: aesState.message,
			stage: aesState.stage,
			follow: aesState.follow,
			flip: aesState.flip,
			aad: aesState.aad,
			tamper: aesState.tamper
		}
	});
}

// The round keys and the trace of block 1 depend on the key and the message, so both are made again when either changes

function learnAESPrepare()
{
	aesRoundKeys = learnAESKeySchedule(aesState.key);
	aesTrace = learnAESTrace(learnAESBlockOne(), aesRoundKeys);
	aesState.stage = Math.min(aesState.stage, aesTrace.length - 1);
}

// AES ARITHMETIC
// A byte is a number in GF(2^8), the field with 256 elements. Adding two bytes is XOR.
// Multiplying is done on the bits as a polynomial, modulo x^8 + x^4 + x^3 + x + 1 (0x11b).

function learnAESxtime(a)
{
	// Multiply by 2 (that is, by x): shift left, and if a bit fell off the top, XOR with 0x1b
	return ((a << 1) ^ ((a & 0x80) ? 0x1b : 0)) & 0xff;
}

function learnAESMultiply(a, b)
{
	let product = 0;

	while (b > 0)
	{
		if (b & 1) {product ^= a}
		a = learnAESxtime(a);
		b >>= 1;
	}

	return product;
}

// The S-box: the inverse of each byte in GF(2^8) (0 has none, and stays 0),
// then a fixed affine map: b ⊕ (b <<< 1) ⊕ (b <<< 2) ⊕ (b <<< 3) ⊕ (b <<< 4) ⊕ 0x63.
// Built here rather than typed in, so it can be checked: S(0x00) = 0x63, S(0x53) = 0xed.

const aesSBox = (function ()
{
	const box = new Uint8Array(256);
	const rotate = function (b, n) {return ((b << n) | (b >> (8 - n))) & 0xff};

	for (let x = 0; x < 256; x++)
	{
		let inverse = 0;

		for (let y = 1; x != 0 && y < 256; y++)
		{
			if (learnAESMultiply(x, y) == 1) {inverse = y; break}
		}

		box[x] = inverse ^ rotate(inverse, 1) ^ rotate(inverse, 2) ^ rotate(inverse, 3) ^ rotate(inverse, 4) ^ 0x63;
	}

	return box;
})();

// KEY SCHEDULE (FIPS 197, KeyExpansion)
// The key gives Nk words of 4 bytes. Each new word is the word Nk places back XOR the word before it;
// every Nk-th word is first rotated, put through the S-box and XORed with a round constant (1, 2, 4, 8 ... 0x1b, 0x36).
// AES-256 also puts the word halfway along through the S-box.

function learnAESKeySchedule(key)
{
	const nk = key.length / 4;
	const rounds = nk + 6;
	const words = [];
	let rcon = 1;

	for (let i = 0; i < 4 * (rounds + 1); i++)
	{
		if (i < nk)
		{
			words.push(Array.from(key.slice(4 * i, 4 * i + 4)));
			continue;
		}

		let temp = words[i - 1].slice();

		if (i % nk == 0)
		{
			temp = [temp[1], temp[2], temp[3], temp[0]];						// RotWord
			temp = temp.map(function (b) {return aesSBox[b]});					// SubWord
			temp[0] ^= rcon;													// Rcon
			rcon = learnAESxtime(rcon);
		}
		else if (nk > 6 && i % nk == 4)
		{
			temp = temp.map(function (b) {return aesSBox[b]});
		}

		words.push(words[i - nk].map(function (b, j) {return b ^ temp[j]}));
	}

	const roundKeys = [];

	for (let round = 0; round <= rounds; round++)
	{
		roundKeys.push(Uint8Array.from([].concat(words[4 * round], words[4 * round + 1], words[4 * round + 2], words[4 * round + 3])));
	}

	return roundKeys;
}

// THE FOUR STEPS OF A ROUND

function learnAESSubBytes(state)
{
	return state.map(function (b) {return aesSBox[b]});
}

function learnAESShiftRows(state)
{
	// Row r moves r places to the left. Works on any 16-item array, so the spread can move with the bytes.
	const out = state.slice();

	for (let row = 1; row < 4; row++)
	{
		for (let column = 0; column < 4; column++)
		{
			out[row + 4 * column] = state[row + 4 * ((column + row) % 4)];
		}
	}

	return out;
}

function learnAESMixColumns(state)
{
	// Each column times the matrix  2 3 1 1 / 1 2 3 1 / 1 1 2 3 / 3 1 1 2  in GF(2^8)
	const out = new Uint8Array(16);
	const m = learnAESMultiply;

	for (let column = 0; column < 4; column++)
	{
		const a = state.slice(4 * column, 4 * column + 4);

		out[4 * column] = m(a[0], 2) ^ m(a[1], 3) ^ a[2] ^ a[3];
		out[4 * column + 1] = a[0] ^ m(a[1], 2) ^ m(a[2], 3) ^ a[3];
		out[4 * column + 2] = a[0] ^ a[1] ^ m(a[2], 2) ^ m(a[3], 3);
		out[4 * column + 3] = m(a[0], 3) ^ a[1] ^ a[2] ^ m(a[3], 2);
	}

	return out;
}

function learnAESAddRoundKey(state, roundKey)
{
	return state.map(function (b, i) {return b ^ roundKey[i]});
}

// Which plaintext bytes each state byte depends on, as a 16-bit mask. Only MixColumns mixes them.

function learnAESMixSpread(spread)
{
	const out = spread.slice();

	for (let column = 0; column < 4; column++)
	{
		const all = spread[4 * column] | spread[4 * column + 1] | spread[4 * column + 2] | spread[4 * column + 3];

		for (let row = 0; row < 4; row++) {out[row + 4 * column] = all}
	}

	return out;
}

// ENCRYPT ONE BLOCK, KEEPING EVERY STAGE
// Stages: the input, AddRoundKey (round 0), then SubBytes, ShiftRows, MixColumns, AddRoundKey for each round,
// with no MixColumns in the last round: 4 × rounds + 1 in all (41 for AES-128, 57 for AES-256).

function learnAESTrace(block, roundKeys)
{
	const rounds = roundKeys.length - 1;
	let state = Uint8Array.from(block);
	let spread = [];

	for (let i = 0; i < 16; i++) {spread.push(1 << i)}

	const trace = [{ round: 0, op: 'input', before: null, after: state, roundKey: null, spread: spread }];

	const step = function (round, op, next, nextSpread, roundKey)
	{
		trace.push({ round: round, op: op, before: state, after: next, roundKey: roundKey, spread: nextSpread });
		state = next;
		spread = nextSpread;
	};

	step(0, 'addroundkey', learnAESAddRoundKey(state, roundKeys[0]), spread, 0);

	for (let round = 1; round <= rounds; round++)
	{
		step(round, 'subbytes', learnAESSubBytes(state), spread, null);
		step(round, 'shiftrows', learnAESShiftRows(state), learnAESShiftRows(spread), null);

		if (round < rounds)
		{
			step(round, 'mixcolumns', learnAESMixColumns(state), learnAESMixSpread(spread), null);
		}

		step(round, 'addroundkey', learnAESAddRoundKey(state, roundKeys[round]), spread, round);
	}

	return trace;
}

function learnAESEncryptBlock(block, roundKeys)
{
	const rounds = roundKeys.length - 1;
	let state = learnAESAddRoundKey(Uint8Array.from(block), roundKeys[0]);

	for (let round = 1; round <= rounds; round++)
	{
		state = learnAESShiftRows(learnAESSubBytes(state));
		if (round < rounds) {state = learnAESMixColumns(state)}
		state = learnAESAddRoundKey(state, roundKeys[round]);
	}

	return state;
}

// The trace index just after round r's AddRoundKey

function learnAESAfterRound(round, rounds)
{
	return (round == 0 ? 1 : (round < rounds ? 1 + 4 * round : 4 * rounds));
}

// STEP 1 | THE KEY AND THE BLOCKS

function learnAESMessageBytes()
{
	return new TextEncoder().encode(aesState.message);
}

// Block 1 of the message. A message shorter than 16 bytes is padded the PKCS#7 way: n bytes of value n.

function learnAESBlockOne()
{
	const bytes = learnAESMessageBytes();
	const block = new Uint8Array(16);
	const length = Math.min(16, bytes.length);

	block.set(bytes.slice(0, length));
	block.fill(16 - length, length);

	return block;
}

function learnAESKeyUpdate()
{
	const root = document.querySelector('[data-aes-step="key"]');

	if (root == null) {return}

	const bytes = learnAESMessageBytes();
	const count = Math.max(1, Math.ceil(bytes.length / 16));
	const lines = [];

	for (let b = 0; b < count; b++)
	{
		const block = bytes.slice(16 * b, 16 * b + 16);

		lines.push('Block ' + (b + 1) + ': ' + (block.length == 0 ? '(empty)' : learnAESHex(block, 4)));
	}

	const last = bytes.length % 16;

	if (bytes.length == 0)
	{
		lines.push('An empty message: block 1 here is all padding, 16 bytes of 10.');
	}
	else if (last != 0)
	{
		lines.push('Block ' + count + ' has ' + last + ' bytes. ' +
			(count == 1 ? 'Step 2 pads it with ' + (16 - last) + ' bytes of ' + learnAESByteHex(16 - last) + '. ' : '') +
			'Modes like CBC pad the last block; GCM needs no padding.');
	}

	learnAESFill(root, 'bytes', bytes.length + ' bytes: ' + learnAESHex(bytes, 4));
	learnAESFill(root, 'blocks', lines.join('<br>'));
	learnAESFill(root, 'state', learnAESGrid(aesTrace[0].after, { label: 'Block 1' }));
}

function learnAESRoundKeyList()
{
	return aesRoundKeys.map(function (roundKey, round)
	{
		return '<span class="aes-k">k' + learnAESSub(round) + '</span>' + learnAESHex(roundKey, 4);
	}).join('<br>');
}

// STEP 2 | ROUND BY ROUND

function learnAESRoundsUpdate()
{
	const root = document.querySelector('[data-aes-step="rounds"]');

	if (root == null || aesTrace == undefined) {return}

	const last = aesTrace.length - 1;
	const rounds = aesRoundKeys.length - 1;

	aesState.stage = Math.max(0, Math.min(last, aesState.stage));

	const t = aesTrace[aesState.stage];
	const changed = (t.before == null ? undefined : Array.from(t.after).map(function (b, i) {return b != t.before[i]}));
	const spread = t.spread.map(function (mask) {return ((mask >> aesState.follow) & 1) == 1});
	const reach = spread.filter(function (on) {return on}).length;
	const keyRound = (t.op == 'input' ? 0 : t.round);

	const range = root.querySelector('[data-aes-input="stage"]');

	if (range != null && Number(range.value) != aesState.stage) {range.value = aesState.stage}

	const follow = root.querySelector('[data-aes-input="follow"]');

	if (follow != null && Number(follow.value) != aesState.follow) {follow.value = aesState.follow}

	learnAESFill(root, 'before', learnAESGrid(t.before, { dim: t.before == null, label: 'Before' }));
	learnAESFill(root, 'sign', aesOperation[t.op].sign);
	learnAESFill(root, 'after', learnAESGrid(t.after, { changed: changed, spread: spread, label: 'After' }));
	learnAESFill(root, 'key-name', 'Round key k' + learnAESSub(keyRound));
	learnAESFill(root, 'key', learnAESGrid(aesRoundKeys[keyRound], { dim: t.op != 'addroundkey', label: 'Round key ' + keyRound }));
	learnAESFill(root, 'stage-count', aesState.stage + ' / ' + last);
	learnAESFill(root, 'follow', 'byte ' + aesState.follow);

	let name = aesOperation[t.op].name;

	if (t.op != 'input')
	{
		name = (t.round == 0 ? 'Round 0' : 'Round ' + t.round + ' of ' + rounds) + ' · ' + name;
	}

	if (aesState.stage == last) {name = name + ' → ciphertext'}

	learnAESFill(root, 'stage-name', name);

	const what = learnAESWhat(t, rounds);

	learnAESFill(root, 'stage-what', what.what);
	learnAESFill(root, 'stage-example', what.example);

	learnAESFill(root, 'spread',
		'Plaintext byte ' + aesState.follow + ' now affects ' + reach + ' of 16 bytes.' +
		(reach == 16 ? ' Full diffusion.' : ''));
}

function learnAESWhat(t, rounds)
{
	const hex = learnAESByteHex;
	const lastRound = (t.round == rounds && t.op != 'input');
	const note = (lastRound && (t.op == 'subbytes' || t.op == 'shiftrows') ? ' Round ' + rounds + ' is the last, so no MixColumns follows.' : '');

	if (t.op == 'input')
	{
		const first = t.after[0];

		return {
			what: 'The first 16 bytes of your message go into a 4 × 4 grid, the state, column by column. Every stage changes this grid.',
			example: 'Byte 0 is ' + (first >= 32 && first < 127 ? '“' + learnAESEscape(String.fromCharCode(first)) + '” = ' : '') + hex(first) + '.'
		};
	}

	if (t.op == 'addroundkey')
	{
		const keyByte = aesRoundKeys[t.roundKey][0];

		return {
			what: (t.round == 0
				? 'Before the first round, every byte is XORed with round key k₀: the first 16 bytes of your key. XOR with the same key again undoes it.'
				: 'Every byte is XORed with round key k' + learnAESSub(t.round) + '. The key schedule makes each round key from the one before, so each round mixes in different key bytes.') +
				(t.round == rounds ? ' This is the last stage: the state is now the ciphertext of block 1.' : ''),
			example: 'Byte 0: ' + hex(t.before[0]) + ' ⊕ ' + hex(keyByte) + ' = ' + hex(t.after[0])
		};
	}

	if (t.op == 'subbytes')
	{
		return {
			what: 'Each byte is swapped for another from one fixed table of 256 values, the S-box. It is the only step that is not linear: without it, AES would be a set of equations that could be solved.' + note,
			example: 'S(' + hex(t.before[0]) + ') = ' + hex(t.after[0]) + '. The S-box takes the byte\'s inverse in GF(2<sup>8</sup>), then mixes its bits and XORs 63.'
		};
	}

	if (t.op == 'shiftrows')
	{
		const row = [1, 5, 9, 13];

		return {
			what: 'Row 0 stays put. Rows 1, 2 and 3 move 1, 2 and 3 places to the left, wrapping round, so the four bytes of a column land in four different columns.' + note,
			example: 'Row 1: ' + row.map(function (i) {return hex(t.before[i])}).join(' ') + ' → ' + row.map(function (i) {return hex(t.after[i])}).join(' ')
		};
	}

	return {
		what: 'Each column is multiplied by a fixed matrix (2 3 1 1, 1 2 3 1, 1 1 2 3, 3 1 1 2), with bytes as numbers in GF(2<sup>8</sup>), where adding is XOR. Every byte of a column now depends on all four.',
		example: 'Column 0: ' + learnAESHex(t.before.slice(0, 4), 1) + ' → ' + learnAESHex(t.after.slice(0, 4), 1)
	};
}

// The same block and key through the browser's own AES. Web Crypto has no ECB, but AES-CBC with an IV of zeros
// encrypts the first block exactly as ECB would: block ⊕ 0 = block.

function learnAESCheck()
{
	const root = document.querySelector('[data-aes-step="rounds"]');

	if (root == null) {return}

	const run = ++aesRun.check;
	const block = aesTrace[0].after;
	const ours = aesTrace[aesTrace.length - 1].after;

	learnAESImportKey('AES-CBC', ['encrypt'])
	.then(function (key)
	{
		return crypto.subtle.encrypt({ name: 'AES-CBC', iv: new Uint8Array(16) }, key, block);
	})
	.then(function (sealed)
	{
		if (run != aesRun.check) {return}

		const theirs = new Uint8Array(sealed).slice(0, 16);
		const same = learnAESHex(theirs) == learnAESHex(ours);

		learnAESFill(root, 'check',
			'This page: ' + learnAESHex(ours, 4) + '<br>' +
			'Web Crypto: ' + learnAESHex(theirs, 4) + '<br>' +
			(same
				? '<span class="text-success">' + aesStyle.pass + ' The same ciphertext.</span>'
				: '<span class="text-danger">' + aesStyle.fail + ' Different.</span>'));
	})
	.catch(function (error)
	{
		learnAESFill(root, 'check', learnAESProblem(error));
	});
}

// STEP 3 | FLIP ONE BIT

function learnAESAvalancheUpdate()
{
	const root = document.querySelector('[data-aes-step="avalanche"]');

	if (root == null || aesTrace == undefined) {return}

	const rounds = aesRoundKeys.length - 1;
	const byte = aesState.flip >> 3;
	const mask = 0x80 >> (aesState.flip & 7);

	const blockA = aesTrace[0].after;
	const blockB = blockA.slice();

	blockB[byte] ^= mask;

	const traceB = learnAESTrace(blockB, aesRoundKeys);
	const cipherA = aesTrace[aesTrace.length - 1].after;
	const cipherB = traceB[traceB.length - 1].after;
	const differ = learnAESBitsDiffer(cipherA, cipherB);

	const perRound = [];

	for (let round = 0; round <= rounds; round++)
	{
		const at = learnAESAfterRound(round, rounds);

		perRound.push(learnAESBitsDiffer(aesTrace[at].after, traceB[at].after));
	}

	learnAESFill(root, 'flip', 'bit ' + aesState.flip + ' · byte ' + byte);
	learnAESFill(root, 'plain-a', learnAESHex(blockA, 4));
	learnAESFill(root, 'plain-b', learnAESHexDiff(blockA, blockB, 4));
	learnAESFill(root, 'cipher-a', learnAESHex(cipherA, 4));
	learnAESFill(root, 'cipher-b', learnAESHexDiff(cipherA, cipherB, 4));
	learnAESFill(root, 'count', differ + ' of 128. Half would be 64.');
	learnAESFill(root, 'bits', learnAESBitsSVG(cipherA, cipherB, differ));
	learnAESFill(root, 'bars', learnAESBarsSVG(perRound));
}

function learnAESBitsSVG(a, b, differ)
{
	const cell = 14;
	const gap = 4;
	const width = 16 * (cell + gap) - gap;
	const height = 8 * (cell + gap) - gap;
	const svg = ['<svg class="aes-bits" viewBox="0 0 ', width, ' ', height, '" role="img" aria-label="', differ, ' of 128 ciphertext bits changed">'];

	for (let n = 0; n < 128; n++)
	{
		const on = ((a[n >> 3] ^ b[n >> 3]) & (0x80 >> (n & 7))) != 0;
		const x = (n % 16) * (cell + gap);
		const y = Math.floor(n / 16) * (cell + gap);

		svg.push('<rect x="', x, '" y="', y, '" width="', cell, '" height="', cell, '" rx="3" fill="', (on ? aesColour.on : aesColour.off), '"/>');
	}

	svg.push('</svg>');

	return svg.join('');
}

function learnAESBarsSVG(perRound)
{
	const width = 440;
	const height = 150;
	const left = 30;
	const top = 18;
	const bottom = 22;
	const plot = height - top - bottom;
	const slot = (width - left) / perRound.length;
	const bar = Math.min(22, slot * 0.62);
	const y = function (bits) {return top + plot - (plot * bits / 128)};
	const font = 'font-family="JetBrains Mono, ui-monospace, monospace" font-size="11"';

	const svg =
	[
		'<svg class="aes-bars" viewBox="0 0 ', width, ' ', height, '" role="img" aria-label="Bits that differ after each round: ', perRound.join(', '), '">',
		'<line x1="', left, '" x2="', width, '" y1="', y(64), '" y2="', y(64), '" stroke="', aesColour.half, '" stroke-dasharray="4 4"/>',
		'<text x="', (left - 6), '" y="', (y(64) + 4), '" text-anchor="end" fill="', aesColour.text, '" ', font, '>64</text>',
		'<text x="', (left - 6), '" y="', (y(128) + 4), '" text-anchor="end" fill="', aesColour.text, '" ', font, '>128</text>',
		'<line x1="', left, '" x2="', width, '" y1="', y(0), '" y2="', y(0), '" stroke="', aesColour.off, '"/>'
	];

	perRound.forEach(function (bits, round)
	{
		const x = left + slot * round + (slot - bar) / 2;

		svg.push(
			'<rect x="', x.toFixed(1), '" y="', y(bits).toFixed(1), '" width="', bar.toFixed(1), '" height="', (y(0) - y(bits)).toFixed(1), '" rx="3" fill="', aesColour.on, '"/>',
			'<text x="', (x + bar / 2).toFixed(1), '" y="', (y(bits) - 5).toFixed(1), '" text-anchor="middle" fill="#fff" ', font, '>', bits, '</text>',
			'<text x="', (x + bar / 2).toFixed(1), '" y="', (height - 6), '" text-anchor="middle" fill="', aesColour.text, '" ', font, '>', round, '</text>'
		);
	});

	svg.push('</svg>');

	return svg.join('');
}

// STEP 4 | A PICTURE: THE dSOCIETY MARK, 64 × 64, ONE BYTE (A PALETTE INDEX) PER PIXEL

function learnAESPicture()
{
	const size = 64;
	const pixels = new Uint8Array(size * size);

	for (let y = 0; y < size; y++)
	{
		for (let x = 0; x < size; x++)
		{
			// The mark's own coordinates: a hexagon of radius 50, points up, with six coloured triangles and a white centre
			const u = ((x + 0.5) / size) * 112 - 56;
			const v = ((y + 0.5) / size) * 112 - 56;
			let index = 0;

			if (Math.abs(u) <= 43.3 && Math.abs(v) + Math.abs(u) / Math.sqrt(3) <= 50)
			{
				if (u * u + v * v <= 81)
				{
					index = 7;
				}
				else
				{
					const angle = Math.atan2(v, u) * 180 / Math.PI;

					index = 1 + Math.floor(((angle + 150 + 360) % 360) / 60);
				}
			}

			pixels[y * size + x] = index;
		}
	}

	return pixels;
}

function learnAESEncryptECB(bytes)
{
	const out = new Uint8Array(bytes.length);

	for (let b = 0; b < bytes.length; b += 16)
	{
		out.set(learnAESEncryptBlock(bytes.slice(b, b + 16), aesRoundKeys), b);
	}

	return out;
}

function learnAESDistinct(bytes)
{
	const blocks = {};

	for (let b = 0; b < bytes.length; b += 16)
	{
		blocks[learnAESHex(bytes.slice(b, b + 16))] = true;
	}

	return Object.keys(blocks).length;
}

// The picture: each byte is a palette index

function learnAESPaint(canvas, bytes)
{
	const rgb = aesColour.picture.map(function (colour)
	{
		return [1, 3, 5].map(function (at) {return parseInt(colour.substr(at, 2), 16)});
	});

	learnAESDraw(canvas, function (i) {return rgb[bytes[i] & 7]});
}

// Ciphertext: each 16-byte block (16 pixels in a row) in one colour, red, green and blue from its first three bytes

function learnAESPaintBlocks(canvas, bytes)
{
	learnAESDraw(canvas, function (i)
	{
		const start = i - (i % 16);

		return [bytes[start], bytes[start + 1], bytes[start + 2]];
	});
}

function learnAESDraw(canvas, colourOf)
{
	if (canvas == null) {return}

	const size = 64;
	const context = canvas.getContext('2d');
	const image = context.createImageData(size, size);

	for (let i = 0; i < size * size; i++)
	{
		const colour = colourOf(i);

		image.data[4 * i] = colour[0];
		image.data[4 * i + 1] = colour[1];
		image.data[4 * i + 2] = colour[2];
		image.data[4 * i + 3] = 255;
	}

	context.putImageData(image, 0, 0);
}

// STEP 5 | AES-GCM WITH WEB CRYPTO

function learnAESGCMEncrypt()
{
	const root = document.querySelector('[data-aes-step="gcm"]');

	if (root == null) {return}

	const run = ++aesRun.gcm;
	const nonce = crypto.getRandomValues(new Uint8Array(12));
	const message = learnAESMessageBytes();
	const aad = new TextEncoder().encode(aesState.aad);

	learnAESImportKey('AES-GCM', ['encrypt'])
	.then(function (key)
	{
		return crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce, additionalData: aad, tagLength: 128 }, key, message);
	})
	.then(function (sealed)
	{
		if (run != aesRun.gcm) {return}

		const bytes = new Uint8Array(sealed);

		aesState.gcm =
		{
			nonce: nonce,
			ciphertext: bytes.slice(0, bytes.length - 16),
			tag: bytes.slice(bytes.length - 16),
			aad: aad,
			message: message
		};

		const packetLength = 12 + aesState.gcm.ciphertext.length + 16;
		const range = root.querySelector('[data-aes-input="tamper"]');

		aesState.tamper = Math.min(aesState.tamper, packetLength - 1);

		if (range != null)
		{
			range.max = packetLength - 1;
			range.value = aesState.tamper;
		}

		learnAESFill(root, 'nonce', learnAESHex(nonce, 4));
		learnAESFill(root, 'ciphertext', (message.length == 0 ? '(none: the message is empty)' : learnAESHex(aesState.gcm.ciphertext, 4)));
		learnAESFill(root, 'tag', learnAESHex(aesState.gcm.tag, 4));

		learnAESTamperUpdate();
	})
	.catch(function (error)
	{
		learnAESFill(root, 'nonce', learnAESProblem(error));
	});
}

function learnAESTamperUpdate()
{
	const root = document.querySelector('[data-aes-step="gcm"]');
	const gcm = aesState.gcm;

	if (root == null || gcm == undefined) {return}

	const run = ++aesRun.tamper;
	const length = gcm.ciphertext.length;
	const packet = learnAESConcat([gcm.nonce, gcm.ciphertext, gcm.tag]);
	const changed = packet.slice();
	const at = Math.max(0, Math.min(packet.length - 1, aesState.tamper));

	changed[at] ^= 0x01;

	const part = (at < 12 ? 'nonce' : (at < 12 + length ? 'ciphertext' : 'tag'));
	const partByte = (part == 'nonce' ? at : (part == 'ciphertext' ? at - 12 : at - 12 - length));

	learnAESFill(root, 'tamper', 'byte ' + at);
	learnAESFill(root, 'tamper-what', part.charAt(0).toUpperCase() + part.slice(1) + ' byte ' + partByte + ': ' + learnAESByteHex(packet[at]) + ' → ' + learnAESByteHex(changed[at]));
	learnAESFill(root, 'packet', learnAESPacket(packet, length, at));

	const nonce = changed.slice(0, 12);
	const ciphertext = changed.slice(12, 12 + length);
	const sealed = changed.slice(12);

	// GCM's first message block uses the counter nonce ‖ 00000002 (00000001 is kept for the tag).
	// AES-CTR from there gives the same keystream, without checking anything.

	const counter = learnAESConcat([nonce, new Uint8Array([0, 0, 0, 2])]);

	Promise.all(
	[
		learnAESImportKey('AES-GCM', ['decrypt']).then(function (key)
		{
			return crypto.subtle.decrypt({ name: 'AES-GCM', iv: gcm.nonce, additionalData: gcm.aad, tagLength: 128 }, key, packet.slice(12));
		}),
		learnAESImportKey('AES-GCM', ['decrypt']).then(function (key)
		{
			return crypto.subtle.decrypt({ name: 'AES-GCM', iv: nonce, additionalData: gcm.aad, tagLength: 128 }, key, sealed);
		})
		.then(function (plain) {return { ok: true, plain: plain }}, function (error) {return { ok: false, error: error }}),
		learnAESImportKey('AES-CTR', ['decrypt']).then(function (key)
		{
			return crypto.subtle.decrypt({ name: 'AES-CTR', counter: counter, length: 32 }, key, ciphertext);
		})
	])
	.then(function (results)
	{
		if (run != aesRun.tamper) {return}

		const asSent = new Uint8Array(results[0]);
		const tampered = results[1];
		const noTag = new Uint8Array(results[2]);

		learnAESFill(root, 'as-sent',
			'<span class="text-success">' + aesStyle.pass + ' The tag checks out.</span> ' +
			'“' + learnAESEscape(learnAESText(asSent)) + '”');

		learnAESFill(root, 'changed',
			(tampered.ok
				? '<span class="text-danger">' + aesStyle.fail + ' Accepted, which should not happen.</span>'
				: '<span class="text-danger">' + aesStyle.fail + ' Rejected: ' + learnAESEscape(tampered.error.name) + '.</span> ' +
					'AES-GCM returns nothing at all, not even the parts that were not changed.'));

		const why =
		{
			nonce: 'The nonce changed, so every keystream byte changed: the whole message comes out wrong, and nothing says so.',
			ciphertext: 'One bit flipped in the ciphertext flips the same bit of the message. Someone without the key can edit what you read.',
			tag: 'Only the tag changed, so counter mode alone reads the message as sent. Only the tag check notices.'
		};

		learnAESFill(root, 'no-tag',
			'“' + learnAESEscape(learnAESText(noTag)) + '”<br>' +
			(length == 0 ? '' : learnAESHexDiff(gcm.message, noTag, 4) + '<br>') +
			why[part]);
	})
	.catch(function (error)
	{
		if (run != aesRun.tamper) {return}

		learnAESFill(root, 'as-sent', learnAESProblem(error));
	});
}

function learnAESPacket(packet, length, at)
{
	const html = [];

	for (let i = 0; i < packet.length; i++)
	{
		const part = (i < 12 ? 'pn' : (i < 12 + length ? 'pc' : 'pt'));

		html.push('<span class="aes-', part, (i == at ? ' aes-px' : ''), '">', learnAESByteHex(packet[i]), '</span>');
	}

	return html.join('');
}

// STEP 6 | THE NONCE FROM STEP 5, USED AGAIN

function learnAESReuseUpdate()
{
	const root = document.querySelector('[data-aes-step="reuse"]');

	if (root == null || aesState.gcm == undefined) {return}

	const run = ++aesRun.reuse;
	const nonce = aesState.gcm.nonce;
	const p1 = new TextEncoder().encode(aesState.message1);
	const p2 = new TextEncoder().encode(aesState.message2);

	learnAESImportKey('AES-GCM', ['encrypt'])
	.then(function (key)
	{
		return Promise.all(
		[
			crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, key, p1),
			crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, key, p2)
		]);
	})
	.then(function (sealed)
	{
		if (run != aesRun.reuse) {return}

		const c1 = new Uint8Array(sealed[0]).slice(0, p1.length);
		const c2 = new Uint8Array(sealed[1]).slice(0, p2.length);
		const n = Math.min(p1.length, p2.length);
		const cx = new Uint8Array(n);
		const px = new Uint8Array(n);
		const recovered = new Uint8Array(n);

		for (let i = 0; i < n; i++)
		{
			cx[i] = c1[i] ^ c2[i];
			px[i] = p1[i] ^ p2[i];
			recovered[i] = cx[i] ^ p1[i];
		}

		const same = learnAESHex(cx) == learnAESHex(px);

		learnAESFill(root, 'c1', learnAESHex(c1, 4));
		learnAESFill(root, 'c2', learnAESHex(c2, 4));
		learnAESFill(root, 'cx', learnAESHex(cx, 4));
		learnAESFill(root, 'px', learnAESHex(px, 4) + '<br>' +
			(same
				? '<span class="text-success">' + aesStyle.pass + ' The same bytes: the key has dropped out.</span>'
				: '<span class="text-danger">' + aesStyle.fail + ' Different.</span>'));

		learnAESFill(root, 'recovered',
			(n == 0
				? 'Type both messages to see this.'
				: '“' + learnAESEscape(learnAESText(recovered)) + '”' +
					(p2.length > n ? '<br>The first ' + n + ' bytes of message 2: as many as the attacker knows of message 1.' : '') +
					'<br>No key needed.'));
	})
	.catch(function (error)
	{
		learnAESFill(root, 'c1', learnAESProblem(error));
	});
}

// WEB CRYPTO

function learnAESImportKey(algorithm, usages)
{
	if (window.crypto == undefined || window.crypto.subtle == undefined)
	{
		return Promise.reject(new Error('Web Crypto is only available on https:// pages.'));
	}

	return crypto.subtle.importKey('raw', aesState.key, { name: algorithm }, false, usages);
}

function learnAESProblem(error)
{
	return '<span class="text-danger">' + aesStyle.fail + ' ' + learnAESEscape(error == undefined ? 'Something went wrong.' : (error.message || error.name)) + '</span>';
}

// UTIL

function learnAESFill(root, role, html)
{
	const element = root.querySelector('[data-role="' + role + '"]');

	if (element != null) {element.innerHTML = html}
}

function learnAESClear(selector)
{
	const view = document.querySelector(selector);

	if (view != null) {view.innerHTML = ''}
}

function learnAESByteHex(b)
{
	return b.toString(16).padStart(2, '0');
}

function learnAESHex(bytes, group)
{
	const hex = Array.from(bytes).map(learnAESByteHex);

	if (group == undefined) {return hex.join('')}

	const groups = [];

	for (let i = 0; i < hex.length; i += group)
	{
		groups.push(hex.slice(i, i + group).join(''));
	}

	return groups.join(' ');
}

// The hex of b, with each hex digit that differs from a marked

function learnAESHexDiff(a, b, group)
{
	const html = [];

	for (let i = 0; i < b.length; i++)
	{
		if (i > 0 && group != undefined && i % group == 0) {html.push(' ')}

		const x = learnAESByteHex(i < a.length ? a[i] : 0);
		const y = learnAESByteHex(b[i]);

		for (let d = 0; d < 2; d++)
		{
			html.push(x[d] == y[d] ? y[d] : '<b class="aes-d">' + y[d] + '</b>');
		}
	}

	return html.join('');
}

function learnAESBitsDiffer(a, b)
{
	let count = 0;

	for (let i = 0; i < a.length; i++)
	{
		let x = a[i] ^ b[i];

		while (x) {count += x & 1; x >>= 1}
	}

	return count;
}

function learnAESConcat(parts)
{
	const out = new Uint8Array(parts.reduce(function (total, part) {return total + part.length}, 0));
	let at = 0;

	parts.forEach(function (part) {out.set(part, at); at += part.length});

	return out;
}

function learnAESText(bytes)
{
	return new TextDecoder('utf-8', { fatal: false }).decode(bytes);
}

function learnAESEscape(text)
{
	return String(text)
		.replace(/&/g, '&amp;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;')
		.replace(/"/g, '&quot;');
}

function learnAESSub(n)
{
	return String(n).split('').map(function (d) {return '₀₁₂₃₄₅₆₇₈₉'[Number(d)]}).join('');
}

// A 4 × 4 grid, drawn row by row; byte i is in row (i mod 4), column (i div 4)

function learnAESGrid(bytes, options)
{
	options = options || {};

	const label = (options.label || 'State') + (bytes == null ? '' : ': ' + learnAESHex(bytes, 4));
	const html = ['<div class="aes-grid', (options.dim ? ' aes-dim' : ''), '" role="img" aria-label="', label, '">'];

	for (let row = 0; row < 4; row++)
	{
		for (let column = 0; column < 4; column++)
		{
			const i = row + 4 * column;
			const classes = ['aes-c'];

			if (options.changed != undefined && options.changed[i]) {classes.push('is-changed')}
			if (options.spread != undefined && options.spread[i]) {classes.push('is-spread')}

			html.push('<span class="', classes.join(' '), '">', (bytes == null ? '' : learnAESByteHex(bytes[i])), '</span>');
		}
	}

	html.push('</div>');

	return html.join('');
}

// EVENTS

document.addEventListener('input', function (event)
{
	const name = (event.target.getAttribute == undefined ? null : event.target.getAttribute('data-aes-input'));

	if (name == null) {return}

	const value = event.target.value;

	if (name == 'message')
	{
		// A new message: block 1 and everything after it change

		aesState.message = value;
		aesState.message1 = undefined;
		aesState.gcm = undefined;
		learnAESPrepare();
		learnAESKeyUpdate();
		learnAESClear('#learn-cryptography-aes-rounds-view');
	}

	if (name == 'stage')
	{
		aesState.stage = Number(value);
		learnAESRoundsUpdate();
	}

	if (name == 'follow')
	{
		aesState.follow = Number(value);
		learnAESRoundsUpdate();
	}

	if (name == 'flip')
	{
		aesState.flip = Number(value);
		learnAESAvalancheUpdate();
	}

	if (name == 'aad')
	{
		// New additional data: encrypt again, with a new nonce

		aesState.aad = value;
		learnAESClear('#learn-cryptography-aes-reuse-view');
		learnAESGCMEncrypt();
	}

	if (name == 'tamper')
	{
		aesState.tamper = Number(value);
		learnAESTamperUpdate();
	}

	if (name == 'message1' || name == 'message2')
	{
		aesState[name] = value;
		learnAESReuseUpdate();
	}

	learnAESStateSave();
});

document.addEventListener('click', function (event)
{
	const move = (event.target.closest == undefined ? null : event.target.closest('[data-aes-move]'));

	if (move == null || aesTrace == undefined) {return}

	aesState.stage = Math.max(0, Math.min(aesTrace.length - 1, aesState.stage + Number(move.getAttribute('data-aes-move'))));

	learnAESRoundsUpdate();
	learnAESStateSave();
});
