import { EntityOS } from '/js/entityos.module.class-1.0.0.js';

const eos = new EntityOS();

// dSOCIETY | LEARN-BY-EXAMPLE

// Getting a "foot-hold" on end-to-end encryption: how two people who have never shared a secret
// end up with keys only they hold, then send messages nobody in between can read or change.

// Step 1: Alice and Bob each have an Ed25519 identity key. It only signs.
// Step 2: each makes a new X25519 key pair for this conversation, and both sign what was exchanged.
// Step 3: X25519 gives both the same 32-byte secret, which never crosses the network.
//         The small copy of the curve from the Ed25519 tab (/learn/cryptography/#ed25519) shows why: a·(b·G) = b·(a·G).
// Step 4: HKDF-SHA256, written out with HMAC, makes one AES key and nonce base for each direction.
//         The X25519 private keys are then deleted (forward secrecy).
// Step 5: AES-GCM messages with a counter in an authenticated header: a changed byte, a changed counter
//         and a replayed message are all refused.
// Step 6: Eve in the middle, with and without the signatures from step 2.

// Everything uses the browser's own Web Crypto (Ed25519, X25519, HMAC, HKDF, SHA-256, AES-GCM), as a real application would.
// Ed25519 and X25519 need Chrome or Edge 137+, Firefox 130+ or Safari 17+.

// Code is free to use.
// It is only provided as to aid learning.

const e2eSize =
{
	128: { key: 16 },
	256: { key: 32 }
};

const e2eStyle =
{
	panel: 'background-color:rgba(0,0,0,0.7); border-radius: 6px; padding:16px;',
	label: 'color:#e8d5cf;',
	value: 'font-family: PT Mono, monospace; font-size: 1rem; color:#baadab; word-break: normal; overflow-wrap: anywhere;',
	pass: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>',
	fail: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>'
};

const e2eColour =
{
	alice: '#f0c870',
	bob: '#8ccbea',
	eve: '#ff8f8f',
	shared: '#f590ae',
	base: '#ffffff',
	curve: '#ffa868',
	pass: '#6fd3a0',
	fail: '#ff8f8f',
	ink: '#1d1528',
	faint: 'rgba(255,255,255,.14)',
	line: 'rgba(255,255,255,.3)',
	text: 'rgba(255,255,255,.62)'
};

const e2ePeople =
{
	alice: { name: 'Alice', code: 1, other: 'bob', direction: 'ab', colour: e2eColour.alice },
	bob: { name: 'Bob', code: 2, other: 'alice', direction: 'ba', colour: e2eColour.bob }
};

const e2eDirection =
{
	ab: { from: 'alice', to: 'bob', info: 'alice to bob', name: 'Alice → Bob' },
	ba: { from: 'bob', to: 'alice', info: 'bob to alice', name: 'Bob → Alice' }
};

// The small copy of Curve25519 used on the Ed25519 tab: the same equation and constants as Ed25519, mod p = 293.
// 296 points = 8 x 37. The 37 multiples of G = (116, 118) form the group used here.
// X25519 works on the same group, written in a different (Montgomery) shape.

const e2eToy =
{
	p: 293,
	d: 259,
	l: 37,
	base: { x: 116, y: 118 }
};

// What the visitor has set so far. Each step reads it; eos keeps a copy of the public parts (scope: learn-cryptography-e2e).

const e2eState =
{
	cipher: 256,
	label: 'dsociety e2e v1',
	alice: undefined,		// { identity, ephemeral, secret, keys }
	bob: undefined,
	hello: undefined,		// step 2: { A, B, bobSigns, bobSignature, aliceSigns, aliceSignature, aliceChecks, bobChecks }
	salt: undefined,		// SHA-256(A ‖ B)
	deleted: false,			// step 4: the X25519 private keys are gone
	toyA: 7,
	toyB: 11,
	compose: { alice: 'Meet at the community hub at 6pm', bob: 'See you there' },
	eve: 'pass',			// step 5: what Eve does to the next message: pass, byte or counter
	send: { ab: 0, ba: 0 },	// the next counter each sender will use
	seen: { ab: -1, ba: -1 },	// the highest counter each receiver has accepted
	log: [],
	last: undefined,		// the last genuine packet, as sent
	shown: undefined,		// the last packet that arrived, as received
	mitm: 'signed'
};

let e2eToyPoints;			// every point on the small curve
let e2eToyMultiples;		// 0·G, 1·G ... 36·G

// Each asynchronous update gets a number, so a slow answer cannot overwrite a newer one

const e2eRun = { people: 0, hello: 0, secret: 0, keys: 0, chat: 0, mitm: 0 };

eos.add(
[
	{
		name: 'learn-cryptography-e2e-people',
		code: function ()
		{
			console.log('Step 1 | Two people, two identities.');

			e2eState.cipher = Number(eos.get(
			{
				scope: 'learn-cryptography-e2e',
				context: 'cipher',
				valueDefault: '256'
			}));

			if (e2eSize[e2eState.cipher] == undefined) {e2eState.cipher = 256}

			learnE2EReset();

			const learnE2EView = eos.view();

			learnE2EView.add(
			[
				'<div style="', e2eStyle.panel, '" class="w-md-100 mt-2 mb-4" data-e2e-step="people">',
					'<h4 class="fw-bold mb-3 mt-1">Step 1 | Two People, Two Identities</h4>',
					'<div class="e2e-row">',
						'<div class="e2e-viz">',
							'<div data-role="cast">', learnE2ECastSVG(), '</div>',
							'<div class="e2e-caption">Everything Alice and Bob send crosses the network. Assume Eve can see all of it, and change any of it.</div>',
						'</div>',
						'<div class="e2e-text">',
							'<div class="" style="', e2eStyle.label, '">Alice\'s identity key: an Ed25519 public key, 32 bytes</div>',
							'<div style="', e2eStyle.value, '" class="mb-1" data-role="alice-id">Asking Web Crypto…</div>',
							'<div class="" style="', e2eStyle.label, '">Bob\'s identity key</div>',
							'<div style="', e2eStyle.value, '" class="mb-1" data-role="bob-id">…</div>',
							'<div class="" style="', e2eStyle.label, '">Their private keys</div>',
							'<div style="', e2eStyle.value, '" class="mb-1">',
								'Made in your browser as non-extractable keys: this page can ask them to sign, but cannot read them.',
							'</div>',
							'<div class="" style="', e2eStyle.label, '">Fingerprints: the first 8 bytes of SHA-256 of each public key</div>',
							'<div style="', e2eStyle.value, '" class="mb-1" data-role="fingerprints">…</div>',
							'<div class="" style="', e2eStyle.label, '">How each already trusts the other\'s key</div>',
							'<div style="', e2eStyle.value, '" class="mb-1">',
								'They compared fingerprints in person, or read the keys from a KERI key event log, or from a certificate. ',
								'Every step after this one relies on that.',
							'</div>',
							'<div class="" style="', e2eStyle.label, '">What an identity key does here</div>',
							'<div style="', e2eStyle.value, '" class="mb-1">',
								'It signs, and nothing else. It never encrypts a message and never agrees a key: ',
								'those jobs go to new X25519 keys in step 2, then to AES-', e2eState.cipher, '-GCM keys in step 4.',
							'</div>',
						'</div>',
					'</div>',
				'</div>',
				'<button type="button" class="btn btn-sm btn-outline-primary text-light entityos-click mb-2"',
					' data-controller="learn-cryptography-e2e-hello" style="width: 200px;">',
					'Exchange Keys',
				'</button>',
				'<div id="learn-cryptography-e2e-hello-view"></div>'
			]);

			learnE2EView.render('#learn-cryptography-e2e-view');

			learnE2EPeople();
		}
	},
	{
		name: 'learn-cryptography-e2e-hello',
		code: function ()
		{
			console.log('Step 2 | Exchange keys, signed.');

			if (e2eState.alice == undefined || e2eState.bob == undefined) {return}

			const learnE2EHelloView = eos.view();

			learnE2EHelloView.add(
			[
				'<div style="', e2eStyle.panel, '" class="w-md-100 mt-2 mb-4" data-e2e-step="hello">',
					'<h4 class="fw-bold mb-3 mt-1">Step 2 | Exchange Keys, Signed</h4>',
					'<div class="e2e-row">',
						'<div class="e2e-viz">',
							'<div data-role="sequence">', learnE2EHelloSVG(), '</div>',
							'<div class="e2e-caption">① and ② carry new X25519 public keys. Each signature covers both keys, so neither can be swapped on the way.</div>',
						'</div>',
						'<div class="e2e-text">',
							'<div class="" style="', e2eStyle.label, '">① Alice → Bob: A, her new X25519 public key (32 bytes)</div>',
							'<div style="', e2eStyle.value, '" class="mb-1" data-role="A">Asking Web Crypto…</div>',
							'<div class="" style="', e2eStyle.label, '">② Bob → Alice: B, his new X25519 public key</div>',
							'<div style="', e2eStyle.value, '" class="mb-1" data-role="B">…</div>',
							'<div class="" style="', e2eStyle.label, '">What Bob signs: the label, “bob”, A and B</div>',
							'<div style="', e2eStyle.value, '" class="mb-1" data-role="bob-signs">…</div>',
							'<div class="" style="', e2eStyle.label, '">Bob\'s Ed25519 signature, sent with B (64 bytes)</div>',
							'<div style="', e2eStyle.value, '" class="mb-1" data-role="bob-signature">…</div>',
							'<div class="" style="', e2eStyle.label, '">Alice checks it with Bob\'s identity key from step 1</div>',
							'<div style="', e2eStyle.value, '" class="mb-1" data-role="alice-checks">…</div>',
							'<div class="" style="', e2eStyle.label, '">③ Alice → Bob: her signature over the label, “alice”, A and B</div>',
							'<div style="', e2eStyle.value, '" class="mb-1" data-role="alice-signature">…</div>',
							'<div class="" style="', e2eStyle.label, '">Bob checks it with Alice\'s identity key</div>',
							'<div style="', e2eStyle.value, '" class="mb-1" data-role="bob-checks">…</div>',
							'<div class="" style="', e2eStyle.label, '">Why new keys</div>',
							'<div style="', e2eStyle.value, '" class="mb-1">',
								'A and B are made for this conversation only. Their private halves, a and b, never leave Alice\'s and Bob\'s browsers, and step 4 deletes them.',
							'</div>',
							'<div class="" style="', e2eStyle.label, '">Why “alice” and “bob” are in what is signed</div>',
							'<div style="', e2eStyle.value, '" class="mb-1">',
								'So nobody can send Bob\'s signature back to him as if it were Alice\'s.',
							'</div>',
						'</div>',
					'</div>',
				'</div>',
				'<button type="button" class="btn btn-sm btn-outline-primary text-light entityos-click mb-2"',
					' data-controller="learn-cryptography-e2e-secret" style="width: 200px;">',
					'Agree on a Secret',
				'</button>',
				'<div id="learn-cryptography-e2e-secret-view"></div>'
			]);

			learnE2EHelloView.render('#learn-cryptography-e2e-hello-view');

			learnE2EHello();
		}
	},
	{
		name: 'learn-cryptography-e2e-secret',
		code: function ()
		{
			console.log('Step 3 | One secret, never sent.');

			if (e2eState.hello == undefined || !e2eState.hello.aliceChecks || !e2eState.hello.bobChecks) {return}

			learnE2EToyInit();

			const learnE2ESecretView = eos.view();

			learnE2ESecretView.add(
			[
				'<div style="', e2eStyle.panel, '" class="w-md-100 mt-2 mb-4" data-e2e-step="secret">',
					'<h4 class="fw-bold mb-3 mt-1">Step 3 | One Secret, Never Sent</h4>',
					'<div class="e2e-row">',
						'<div class="e2e-viz">',
							'<div data-role="cloud"></div>',
							'<div class="e2e-ctl">',
								'<label for="learn-cryptography-e2e-toy-a">Alice\'s secret a</label>',
								'<input type="range" id="learn-cryptography-e2e-toy-a" min="1" max="', (e2eToy.l - 1), '" step="1" value="', e2eState.toyA, '" data-e2e-input="toyA">',
								'<output data-role="toyA"></output>',
							'</div>',
							'<div class="e2e-ctl">',
								'<label for="learn-cryptography-e2e-toy-b">Bob\'s secret b</label>',
								'<input type="range" id="learn-cryptography-e2e-toy-b" min="1" max="', (e2eToy.l - 1), '" step="1" value="', e2eState.toyB, '" data-e2e-input="toyB">',
								'<output data-role="toyB"></output>',
							'</div>',
							'<div class="e2e-caption">',
								'The small copy of Curve25519 from the Ed25519 tab (p = 293). Orange: the 37 points made by adding G to itself. ',
								'Alice publishes a·G, Bob publishes b·G, and both arrive at the pink point, ab·G.',
							'</div>',
						'</div>',
						'<div class="e2e-text">',
							'<div class="" style="', e2eStyle.label, '">Small copy: Alice multiplies Bob\'s public point by her secret a</div>',
							'<div style="', e2eStyle.value, '" class="mb-1" data-role="toy-alice"></div>',
							'<div class="" style="', e2eStyle.label, '">Bob multiplies Alice\'s public point by his secret b</div>',
							'<div style="', e2eStyle.value, '" class="mb-1" data-role="toy-bob"></div>',
							'<div class="" style="', e2eStyle.label, '">Eve sees G, a·G and b·G</div>',
							'<div style="', e2eStyle.value, '" class="mb-1" data-role="toy-eve"></div>',
							'<div class="" style="', e2eStyle.label, '">Real X25519: Alice computes X25519(a, B)</div>',
							'<div style="', e2eStyle.value, '" class="mb-1" data-role="alice-secret">Asking Web Crypto…</div>',
							'<div class="" style="', e2eStyle.label, '">Bob computes X25519(b, A)</div>',
							'<div style="', e2eStyle.value, '" class="mb-1" data-role="bob-secret">…</div>',
							'<div class="" style="', e2eStyle.label, '">Do they match?</div>',
							'<div style="', e2eStyle.value, '" class="mb-1" data-role="match">…</div>',
							'<div class="" style="', e2eStyle.label, '">What crossed the network</div>',
							'<div style="', e2eStyle.value, '" class="mb-1">',
								'A and B: 64 bytes in all, both public. The 32-byte secret was never sent.',
							'</div>',
							'<div class="" style="', e2eStyle.label, '">Eve sends a weak public key: 32 zero bytes</div>',
							'<div style="', e2eStyle.value, '" class="mb-1" data-role="zero">…</div>',
						'</div>',
					'</div>',
				'</div>',
				'<button type="button" class="btn btn-sm btn-outline-primary text-light entityos-click mb-2"',
					' data-controller="learn-cryptography-e2e-keys" style="width: 200px;">',
					'Derive the Keys',
				'</button>',
				'<div id="learn-cryptography-e2e-keys-view"></div>'
			]);

			learnE2ESecretView.render('#learn-cryptography-e2e-secret-view');

			learnE2EToyUpdate();
			learnE2ESecret();
		}
	},
	{
		name: 'learn-cryptography-e2e-keys',
		code: function ()
		{
			console.log('Step 4 | From secret to keys (HKDF).');

			if (e2eState.alice == undefined || e2eState.alice.secret == undefined || e2eState.bob.secret == undefined) {return}

			const size = e2eSize[e2eState.cipher].key;
			const learnE2EKeysView = eos.view();

			learnE2EKeysView.add(
			[
				'<div style="', e2eStyle.panel, '" class="w-md-100 mt-2 mb-4" data-e2e-step="keys">',
					'<h4 class="fw-bold mb-3 mt-1">Step 4 | From Secret to Keys (HKDF)</h4>',
					'<div class="e2e-row">',
						'<div class="e2e-viz">',
							'<div data-role="flow">', learnE2EHKDFSVG(), '</div>',
							'<div class="e2e-caption">HKDF-SHA256 (RFC 5869): Extract once, then Expand once for each direction. Every box is an HMAC-SHA256.</div>',
						'</div>',
						'<div class="e2e-text">',
							'<div class="" style="', e2eStyle.label, '">Input: the shared secret from step 3 (32 bytes)</div>',
							'<div style="', e2eStyle.value, '" class="mb-1" data-role="secret">…</div>',
							'<div class="" style="', e2eStyle.label, '">Salt: SHA-256 of A ‖ B, so the keys belong to this handshake only</div>',
							'<div style="', e2eStyle.value, '" class="mb-1" data-role="salt">…</div>',
							'<div class="" style="', e2eStyle.label, '">Extract: PRK = HMAC-SHA256(salt, secret)</div>',
							'<div style="', e2eStyle.value, '" class="mb-1" data-role="prk">…</div>',
							'<div class="" style="', e2eStyle.label, '">Label: change one letter and every key below changes</div>',
							'<input type="text" class="form-control mb-1" data-e2e-input="label" aria-label="Label" value="', learnE2EEscape(e2eState.label), '">',
							'<div class="" style="', e2eStyle.label, '">Expand with “… alice to bob”: an AES-', e2eState.cipher, ' key (', size, ' bytes), then a nonce base (12 bytes)</div>',
							'<div style="', e2eStyle.value, '" class="mb-1" data-role="ab">…</div>',
							'<div class="" style="', e2eStyle.label, '">Expand with “… bob to alice”</div>',
							'<div style="', e2eStyle.value, '" class="mb-1" data-role="ba">…</div>',
							'<div class="" style="', e2eStyle.label, '">Checks</div>',
							'<div style="', e2eStyle.value, '" class="mb-1" data-role="checks">…</div>',
							'<div class="" style="', e2eStyle.label, '">Why not use the secret as the key?</div>',
							'<div style="', e2eStyle.value, '" class="mb-1">',
								'The X25519 output is a point\'s coordinate, not 32 evenly random bytes, and one secret is not enough for two directions. ',
								'HKDF turns it into as many independent keys as are needed. ',
								'With one key for each direction, Alice and Bob can both count their messages from 0 and never use the same key and nonce twice.',
							'</div>',
							'<div class="" style="', e2eStyle.label, '">Forget the private keys</div>',
							'<div style="', e2eStyle.value, '" class="mb-1" data-role="forget">…</div>',
						'</div>',
					'</div>',
				'</div>',
				'<button type="button" class="btn btn-sm btn-outline-primary text-light entityos-click mb-2"',
					' data-controller="learn-cryptography-e2e-chat" style="width: 200px;">',
					'Send Messages',
				'</button>',
				'<div id="learn-cryptography-e2e-chat-view"></div>'
			]);

			learnE2EKeysView.render('#learn-cryptography-e2e-keys-view');

			learnE2EKeys();
		}
	},
	{
		name: 'learn-cryptography-e2e-chat',
		code: function ()
		{
			console.log('Step 5 | Send, read, reject (AES-GCM).');

			if (e2eState.alice == undefined || e2eState.alice.keys == undefined || e2eState.bob.keys == undefined) {return}

			learnE2EChatReset();

			const learnE2EChatView = eos.view();

			learnE2EChatView.add(
			[
				'<div style="', e2eStyle.panel, '" class="w-md-100 mt-2 mb-4" data-e2e-step="chat">',
					'<h4 class="fw-bold mb-3 mt-1">Step 5 | Send, Read, Reject (AES-GCM)</h4>',
					'<div class="e2e-row">',
						'<div class="e2e-viz">',
							'<div class="e2e-chat" data-role="log" aria-live="polite"></div>',
							'<div class="e2e-compose">',
								'<input type="text" class="form-control" data-e2e-input="compose-alice" aria-label="Alice\'s message" value="', learnE2EEscape(e2eState.compose.alice), '">',
								'<button type="button" class="btn btn-sm btn-outline-primary text-light" data-e2e-send="alice">Send as Alice</button>',
							'</div>',
							'<div class="e2e-compose">',
								'<input type="text" class="form-control" data-e2e-input="compose-bob" aria-label="Bob\'s message" value="', learnE2EEscape(e2eState.compose.bob), '">',
								'<button type="button" class="btn btn-sm btn-outline-primary text-light" data-e2e-send="bob">Send as Bob</button>',
							'</div>',
							'<div class="e2e-caption mb-1">Eve, on the network, will do this to the next message:</div>',
							'<div class="e2e-pills is-eve" role="radiogroup" aria-label="What Eve does to the next message">',
								learnE2EPill('eve', 'pass', 'Pass it on', e2eState.eve),
								learnE2EPill('eve', 'byte', 'Change a byte', e2eState.eve),
								learnE2EPill('eve', 'counter', 'Change the counter', e2eState.eve),
							'</div>',
							'<button type="button" class="btn btn-sm btn-outline-primary text-light mt-2" data-e2e-action="replay">Eve: Send the Last One Again</button>',
						'</div>',
						'<div class="e2e-text">',
							'<div class="" style="', e2eStyle.label, '">The last packet, as it arrived: header ‖ ciphertext ‖ tag</div>',
							'<div class="e2e-pk mb-1" data-role="packet">Send a message to see it.</div>',
							'<div class="e2e-legend"><span><i class="e2e-sw-h"></i>Header: sender, counter</span><span><i class="e2e-sw-c"></i>Ciphertext</span><span><i class="e2e-sw-t"></i>Tag</span><span><i class="e2e-sw-x"></i>Changed by Eve</span></div>',
							'<div class="" style="', e2eStyle.label, '">Key</div>',
							'<div style="', e2eStyle.value, '" class="mb-1" data-role="key">…</div>',
							'<div class="" style="', e2eStyle.label, '">Nonce: the nonce base ⊕ the counter</div>',
							'<div style="', e2eStyle.value, '" class="mb-1" data-role="nonce">…</div>',
							'<div class="" style="', e2eStyle.label, '">Additional data: the header, checked by the tag but not hidden</div>',
							'<div style="', e2eStyle.value, '" class="mb-1" data-role="aad">…</div>',
							'<div class="" style="', e2eStyle.label, '">What the receiver checks, in order</div>',
							'<div style="', e2eStyle.value, '" class="mb-1" data-role="checks">',
								'1. The tag, over the header and the ciphertext.<br>',
								'2. The counter is higher than any already accepted from this sender.<br>',
								'Only then are the words shown.',
							'</div>',
							'<div class="" style="', e2eStyle.label, '">What Eve learns</div>',
							'<div style="', e2eStyle.value, '" class="mb-1">',
								'Who sent each message, its number and its length. Not the words, and no way to change them unnoticed.',
							'</div>',
						'</div>',
					'</div>',
				'</div>',
				'<button type="button" class="btn btn-sm btn-outline-primary text-light entityos-click mb-2"',
					' data-controller="learn-cryptography-e2e-mitm" style="width: 200px;">',
					'Eve in the Middle',
				'</button>',
				'<div id="learn-cryptography-e2e-mitm-view"></div>'
			]);

			learnE2EChatView.render('#learn-cryptography-e2e-chat-view');

			learnE2EChatUpdate();
		}
	},
	{
		name: 'learn-cryptography-e2e-mitm',
		code: function ()
		{
			console.log('Step 6 | Eve in the middle.');

			if (e2eState.alice == undefined || e2eState.alice.keys == undefined) {return}

			const learnE2EMitmView = eos.view();

			learnE2EMitmView.add(
			[
				'<div style="', e2eStyle.panel, '" class="w-md-100 mt-2 mb-4" data-e2e-step="mitm">',
					'<h4 class="fw-bold mb-3 mt-1">Step 6 | Eve in the Middle</h4>',
					'<div class="e2e-pills mb-3" role="radiogroup" aria-label="The handshake">',
						learnE2EPill('mitm', 'signed', 'Signed, as in step 2', e2eState.mitm),
						learnE2EPill('mitm', 'unsigned', 'Without signatures', e2eState.mitm),
					'</div>',
					'<div class="e2e-row">',
						'<div class="e2e-viz">',
							'<div data-role="sequence"></div>',
							'<div class="e2e-caption" data-role="caption"></div>',
						'</div>',
						'<div class="e2e-text" data-role="story">Asking Web Crypto…</div>',
					'</div>',
				'</div>'
			]);

			learnE2EMitmView.render('#learn-cryptography-e2e-mitm-view');

			learnE2EMitm();
		}
	}
]);

// STATE

function learnE2EStateSave()
{
	eos.set(
	{
		scope: 'learn-cryptography-e2e',
		context: 'state',
		value:
		{
			cipher: e2eState.cipher,
			label: e2eState.label,
			toyA: e2eState.toyA,
			toyB: e2eState.toyB,
			eve: e2eState.eve,
			mitm: e2eState.mitm
		}
	});
}

function learnE2EReset()
{
	e2eState.alice = undefined;
	e2eState.bob = undefined;
	e2eState.hello = undefined;
	e2eState.salt = undefined;
	e2eState.deleted = false;

	for (const run in e2eRun) {e2eRun[run]++}

	learnE2EChatReset();
	learnE2EStateSave();
}

function learnE2EChatReset()
{
	e2eState.send = { ab: 0, ba: 0 };
	e2eState.seen = { ab: -1, ba: -1 };
	e2eState.log = [];
	e2eState.last = undefined;
	e2eState.shown = undefined;
}

// STEP 1 | IDENTITIES

function learnE2EPeople()
{
	const root = document.querySelector('[data-e2e-step="people"]');

	if (root == null) {return}

	const run = ++e2eRun.people;

	Promise.all([learnE2EIdentity(), learnE2EIdentity()])
	.then(async function (identities)
	{
		const fingerprints = await Promise.all(identities.map(function (identity) {return learnE2ESHA256(identity.publicRaw)}));

		if (run != e2eRun.people) {return}

		e2eState.alice = { identity: identities[0], fingerprint: fingerprints[0].slice(0, 8) };
		e2eState.bob = { identity: identities[1], fingerprint: fingerprints[1].slice(0, 8) };

		learnE2EFill(root, 'alice-id', learnE2EHex(e2eState.alice.identity.publicRaw, 4));
		learnE2EFill(root, 'bob-id', learnE2EHex(e2eState.bob.identity.publicRaw, 4));
		learnE2EFill(root, 'fingerprints',
			'<span class="e2e-who-a">Alice</span> ' + learnE2EHex(e2eState.alice.fingerprint, 2) + '<br>' +
			'<span class="e2e-who-b">Bob</span> ' + learnE2EHex(e2eState.bob.fingerprint, 2));
		learnE2EFill(root, 'cast', learnE2ECastSVG());
	})
	.catch(function (error)
	{
		if (run != e2eRun.people) {return}

		learnE2EFill(root, 'alice-id', learnE2EProblem(error));
		learnE2EFill(root, 'bob-id', '');
	});
}

// STEP 2 | THE SIGNED HANDSHAKE

function learnE2EHello()
{
	const root = document.querySelector('[data-e2e-step="hello"]');

	if (root == null) {return}

	const run = ++e2eRun.hello;
	const alice = e2eState.alice;
	const bob = e2eState.bob;

	e2eState.hello = undefined;
	e2eState.deleted = false;

	(async function ()
	{
		// ① Alice makes a new X25519 key pair and sends A

		alice.ephemeral = await learnE2EEphemeral();

		// ② Bob makes his, signs the label, "bob", A and B, and sends B with the signature

		bob.ephemeral = await learnE2EEphemeral();

		const A = alice.ephemeral.publicRaw;
		const B = bob.ephemeral.publicRaw;
		const bobSigns = learnE2ETranscript('bob', A, B);
		const bobSignature = await learnE2ESign(bob.identity.privateKey, bobSigns);

		// Alice checks Bob's signature against the keys she saw, with the identity key she already trusts

		const aliceChecks = await learnE2EVerify(bob.identity.publicRaw, bobSignature, learnE2ETranscript('bob', A, B));

		// ③ Alice signs the label, "alice", A and B; Bob checks it

		const aliceSigns = learnE2ETranscript('alice', A, B);
		const aliceSignature = await learnE2ESign(alice.identity.privateKey, aliceSigns);
		const bobChecks = await learnE2EVerify(alice.identity.publicRaw, aliceSignature, learnE2ETranscript('alice', A, B));

		return { A: A, B: B, bobSigns: bobSigns, bobSignature: bobSignature, aliceChecks: aliceChecks, aliceSigns: aliceSigns, aliceSignature: aliceSignature, bobChecks: bobChecks };
	})()
	.then(function (hello)
	{
		if (run != e2eRun.hello) {return}

		e2eState.hello = hello;

		learnE2EFill(root, 'A', learnE2EHex(hello.A, 4));
		learnE2EFill(root, 'B', learnE2EHex(hello.B, 4));
		learnE2EFill(root, 'bob-signs', learnE2ETranscriptHTML(hello.bobSigns));
		learnE2EFill(root, 'bob-signature', learnE2EHex(hello.bobSignature, 4));
		learnE2EFill(root, 'alice-checks', learnE2EVerdict(hello.aliceChecks, 'Valid: this really is Bob, and he saw the same A.', 'Not valid. Alice stops here.'));
		learnE2EFill(root, 'alice-signature', learnE2EHex(hello.aliceSignature, 4));
		learnE2EFill(root, 'bob-checks', learnE2EVerdict(hello.bobChecks, 'Valid: this really is Alice, and she saw the same B.', 'Not valid. Bob stops here.'));
		learnE2EFill(root, 'sequence', learnE2EHelloSVG());
	})
	.catch(function (error)
	{
		if (run != e2eRun.hello) {return}

		learnE2EFill(root, 'A', learnE2EProblem(error));
	});
}

// What each side signs: the label, the signer's role, then both X25519 public keys

function learnE2ETranscript(role, A, B)
{
	return learnE2EConcat([learnE2EBytes(e2eState.label + ' | ' + role + ' | '), A, B]);
}

function learnE2ETranscriptHTML(bytes)
{
	const text = learnE2EBytes(e2eState.label + ' | bob | ').length;

	return '“' + learnE2EEscape(e2eState.label) + ' | bob | ” ‖ A ‖ B: ' + bytes.length + ' bytes (' + text + ' of text, then 32 + 32)';
}

// STEP 3 | THE SHARED SECRET

function learnE2ESecret()
{
	const root = document.querySelector('[data-e2e-step="secret"]');
	const hello = e2eState.hello;

	if (root == null || hello == undefined) {return}

	const run = ++e2eRun.secret;
	const alice = e2eState.alice;
	const bob = e2eState.bob;

	Promise.all(
	[
		learnE2EAgree(alice.ephemeral.privateKey, hello.B),
		learnE2EAgree(bob.ephemeral.privateKey, hello.A),
		learnE2ELowOrder(alice.ephemeral.privateKey)
	])
	.then(function (results)
	{
		if (run != e2eRun.secret) {return}

		alice.secret = results[0];
		bob.secret = results[1];

		const same = (learnE2EHex(alice.secret) == learnE2EHex(bob.secret));

		learnE2EFill(root, 'alice-secret', learnE2EHex(alice.secret, 4));
		learnE2EFill(root, 'bob-secret', learnE2EHex(bob.secret, 4));
		learnE2EFill(root, 'match', learnE2EVerdict(same, 'The same 32 bytes, worked out separately at each end.', 'Different.'));
		learnE2EFill(root, 'zero', results[2]);
	})
	.catch(function (error)
	{
		if (run != e2eRun.secret) {return}

		learnE2EFill(root, 'alice-secret', learnE2EProblem(error));
	});
}

// A public key of 32 zero bytes is a point of small order: X25519 with it gives all zeros, whatever the private key.
// RFC 7748 (section 6.1) allows a check for that; Web Crypto must refuse it.

function learnE2ELowOrder(privateKey)
{
	return learnE2EAgree(privateKey, new Uint8Array(32))
	.then(function (secret)
	{
		const zero = secret.every(function (b) {return b == 0});

		return (zero
			? '<span class="text-danger">' + e2eStyle.fail + ' Accepted: the “secret” is 32 zero bytes, which Eve knows too.</span> Check for this before using a secret.'
			: 'Accepted, giving ' + learnE2EHex(secret.slice(0, 8)) + '…');
	},
	function (error)
	{
		return '<span class="text-success">' + e2eStyle.pass + ' Refused (' + learnE2EEscape(error.name) + ').</span> ' +
			'It is a point of small order, so X25519 with it gives all zeros whatever a is, and Eve would know the secret. Web Crypto checks for that, as RFC 7748 allows.';
	});
}

// The small copy: a·(b·G) and b·(a·G), on the curve from the Ed25519 tab

function learnE2EToyUpdate()
{
	const root = document.querySelector('[data-e2e-step="secret"]');

	if (root == null) {return}

	learnE2EToyInit();

	const a = e2eState.toyA;
	const b = e2eState.toyB;
	const l = e2eToy.l;
	const G = e2eToyMultiples[1];
	const A = e2eToyMultiples[a];
	const B = e2eToyMultiples[b];
	const ab = (a * b) % l;
	const S = e2eToyMultiples[ab];
	const fromAlice = learnE2EToyMultiply(a, B);
	const fromBob = learnE2EToyMultiply(b, A);
	const wrap = (a * b >= l ? ' = ' + ab + '·G, as the count wraps round after ' + l : '');

	learnE2EFill(root, 'toyA', String(a));
	learnE2EFill(root, 'toyB', String(b));

	learnE2EFill(root, 'cloud', learnE2ECloudSVG(
	{
		label: 'The small curve, with G, a·G, b·G and the shared point ab·G marked',
		markers:
		[
			{ point: G, colour: e2eColour.base, label: 'G' },
			{ point: A, colour: e2eColour.alice, label: 'a·G' },
			{ point: B, colour: e2eColour.bob, label: 'b·G' },
			{ point: S, colour: e2eColour.shared, label: 'ab·G', ring: true }
		]
	}));

	learnE2EFill(root, 'toy-alice',
		a + ' · (' + b + '·G) = ' + (a * b) + '·G' + wrap + '<br>= ' + learnE2EPoint(fromAlice));

	learnE2EFill(root, 'toy-bob',
		b + ' · (' + a + '·G) = ' + (a * b) + '·G' + wrap + '<br>= ' + learnE2EPoint(fromBob) + ' ' +
		learnE2EVerdict(fromAlice.x == fromBob.x && fromAlice.y == fromBob.y, 'The same point.', 'Different.'));

	learnE2EFill(root, 'toy-eve',
		'a·G = ' + learnE2EPoint(A) + ', b·G = ' + learnE2EPoint(B) + '. To reach ab·G she needs a or b. ' +
		'Here she can count: G, 2·G, 3·G… and hits a·G after ' + a + ' tries. ' +
		'Curve25519\'s group has about 2<sup>252</sup> points, and nobody knows a way to count that far.');
}

// STEP 4 | HKDF

function learnE2EKeys()
{
	const root = document.querySelector('[data-e2e-step="keys"]');
	const hello = e2eState.hello;
	const alice = e2eState.alice;
	const bob = e2eState.bob;

	if (root == null || hello == undefined || alice.secret == undefined) {return}

	const run = ++e2eRun.keys;
	const size = e2eSize[e2eState.cipher].key;

	alice.keys = undefined;
	bob.keys = undefined;

	(async function ()
	{
		// Each side works out the salt and the keys from its own copy of the secret

		const saltAlice = await learnE2ESHA256(learnE2EConcat([hello.A, hello.B]));
		const saltBob = await learnE2ESHA256(learnE2EConcat([hello.A, hello.B]));
		const keysAlice = await learnE2EDerive(alice.secret, saltAlice, e2eState.label, size);
		const keysBob = await learnE2EDerive(bob.secret, saltBob, e2eState.label, size);

		// The browser's own HKDF, to check the written-out one

		const browser = await learnE2EHKDFBrowser(alice.secret, saltAlice, keysAlice.ab.info, size + 12);

		return { salt: saltAlice, alice: keysAlice, bob: keysBob, browser: browser };
	})()
	.then(function (result)
	{
		if (run != e2eRun.keys) {return}

		e2eState.salt = result.salt;
		alice.keys = result.alice;
		bob.keys = result.bob;

		const sameAsBob = ['ab', 'ba'].every(function (direction)
		{
			return learnE2EHex(result.alice[direction].okm) == learnE2EHex(result.bob[direction].okm);
		});

		const sameAsBrowser = (learnE2EHex(result.browser) == learnE2EHex(result.alice.ab.okm));

		learnE2EFill(root, 'secret', learnE2EHex(alice.secret, 4));
		learnE2EFill(root, 'salt', learnE2EHex(result.salt, 4));
		learnE2EFill(root, 'prk', learnE2EHex(result.alice.prk, 4));
		learnE2EFill(root, 'ab', learnE2EKeyHTML(result.alice.ab));
		learnE2EFill(root, 'ba', learnE2EKeyHTML(result.alice.ba));

		learnE2EFill(root, 'checks',
			learnE2EVerdict(sameAsBob, 'Bob ran the same steps on his copy of the secret and got the same keys.', 'Bob\'s keys differ.') + '<br>' +
			learnE2EVerdict(sameAsBrowser, 'Web Crypto\'s own HKDF gives the same bytes as the HMAC steps here.', 'Web Crypto\'s HKDF differs.'));

		// Forward secrecy: the X25519 private keys are no longer needed, so they go

		alice.ephemeral.privateKey = undefined;
		bob.ephemeral.privateKey = undefined;
		e2eState.deleted = true;

		learnE2EFill(root, 'forget',
			'<span class="text-success">' + e2eStyle.pass + ' Alice has deleted a, and Bob has deleted b.</span> ' +
			'From now on nobody, not even Alice and Bob, can work this secret out again. ' +
			'Steal both identity keys next year and the messages recorded today stay sealed: that is forward secrecy. ' +
			'(A real app deletes the secret too. This page keeps it so you can change the label.)');
	})
	.catch(function (error)
	{
		if (run != e2eRun.keys) {return}

		learnE2EFill(root, 'ab', learnE2EProblem(error));
	});
}

function learnE2EKeyHTML(direction)
{
	return '<span class="e2e-k">key</span> ' + learnE2EHex(direction.key, 4) + '<br>' +
		'<span class="e2e-k">iv</span> ' + learnE2EHex(direction.iv, 4);
}

// STEP 5 | MESSAGES

function learnE2EChatUpdate()
{
	const root = document.querySelector('[data-e2e-step="chat"]');

	if (root == null) {return}

	const log = root.querySelector('[data-role="log"]');

	if (log != null)
	{
		const recent = e2eState.log.slice(-6);

		log.innerHTML = (recent.length == 0
			? '<p class="e2e-empty">No messages yet. Alice goes first.</p>'
			: recent.map(learnE2EMessageHTML).join(''));

		log.scrollTop = log.scrollHeight;
	}

	const shown = e2eState.shown;

	if (shown == undefined) {return}

	const keys = e2eState[e2eDirection[shown.direction].to].keys[shown.direction];

	learnE2EFill(root, 'packet', learnE2EPacket(shown.wire, shown.changed));
	learnE2EFill(root, 'key', e2eDirection[shown.direction].name + ': ' + learnE2EHex(keys.key, 4));
	learnE2EFill(root, 'nonce',
		learnE2EHex(keys.iv, 4) + ' ⊕ counter ' + shown.counter + '<br>= ' + learnE2EHex(learnE2ENonce(keys.iv, shown.counter), 4));
	learnE2EFill(root, 'aad', learnE2EHex(shown.wire.slice(0, 9), 1) + ' (sender ' + shown.wire[0] + ', counter ' + shown.counter + ')');
}

function learnE2EMessageHTML(entry)
{
	const who = (entry.by == 'eve' ? 'eve' : entry.from);
	const html = ['<div class="e2e-msg is-', who, '">'];

	html.push('<small>', learnE2EEscape(entry.title), '</small>');

	if (entry.says != undefined) {html.push('<span>“', learnE2EEscape(entry.says), '”</span>')}

	html.push('<span class="e2e-st">', entry.status, '</span></div>');

	return html.join('');
}

function learnE2ESend(sender)
{
	const root = document.querySelector('[data-e2e-step="chat"]');

	if (root == null || e2eState[sender].keys == undefined) {return}

	const run = ++e2eRun.chat;
	const receiver = e2ePeople[sender].other;
	const text = e2eState.compose[sender];
	const eve = e2eState.eve;

	learnE2ESeal(sender, text)
	.then(async function (packet)
	{
		const wire = packet.wire.slice();
		let changed;

		if (eve == 'byte')
		{
			// The lowest bit of the first ciphertext byte (or of the tag, if the message is empty)

			changed = 9;
			wire[changed] ^= 0x01;
		}

		if (eve == 'counter')
		{
			// One higher, so it looks newer

			changed = 8;
			new DataView(wire.buffer).setBigUint64(1, BigInt(packet.counter + 1));
		}

		const opened = await learnE2EOpen(receiver, wire);

		return { packet: packet, wire: wire, changed: changed, opened: opened };
	})
	.then(function (result)
	{
		if (run != e2eRun.chat) {return}

		const packet = result.packet;
		const opened = result.opened;
		const by = (result.changed == undefined ? sender : 'eve');
		const name = e2ePeople[receiver].name;

		if (result.changed == undefined) {e2eState.last = packet}

		e2eState.log.push(
		{
			from: sender,
			by: by,
			title: e2ePeople[sender].name + ' → ' + name + ' · #' + packet.counter + (by == 'eve' ? ' · changed by Eve' : ''),
			says: text,
			status: learnE2EOpenedHTML(opened, name)
		});

		e2eState.shown = { wire: result.wire, changed: result.changed, counter: (opened.counter == undefined ? packet.counter : opened.counter), direction: packet.direction };

		learnE2EChatUpdate();
	})
	.catch(function (error)
	{
		if (run != e2eRun.chat) {return}

		learnE2EFill(root, 'packet', learnE2EProblem(error));
	});
}

function learnE2EReplay()
{
	const root = document.querySelector('[data-e2e-step="chat"]');
	const last = e2eState.last;

	if (root == null) {return}

	if (last == undefined)
	{
		learnE2EFill(root, 'packet', 'Nothing to replay yet: send a message first.');
		return;
	}

	const run = ++e2eRun.chat;
	const receiver = e2eDirection[last.direction].to;
	const name = e2ePeople[receiver].name;

	learnE2EOpen(receiver, last.wire)
	.then(function (opened)
	{
		if (run != e2eRun.chat) {return}

		e2eState.log.push(
		{
			from: last.sender,
			by: 'eve',
			title: 'Eve → ' + name + ' · #' + last.counter + ' again',
			says: undefined,
			status: learnE2EOpenedHTML(opened, name)
		});

		e2eState.shown = { wire: last.wire, changed: undefined, counter: last.counter, direction: last.direction };

		learnE2EChatUpdate();
	});
}

function learnE2EOpenedHTML(opened, name)
{
	if (opened.ok)
	{
		return '<span class="text-success">' + e2eStyle.pass + ' ' + name + ' read it.</span>';
	}

	const why =
	{
		tag: 'the tag does not match, so nothing is shown.',
		replay: 'the tag checks out, but #' + opened.counter + ' was already read. A replay.',
		sender: 'it claims to come from ' + name + ' themselves.',
		short: 'it is too short to hold a header and a tag.'
	};

	return '<span class="text-danger">' + e2eStyle.fail + ' ' + name + ' refused it: ' + (why[opened.reason] || 'it could not be opened.') + '</span>';
}

// The wire format: header (sender: 1 byte, counter: 8 bytes) ‖ AES-GCM ciphertext ‖ 16-byte tag.
// The header is the additional data, so the tag covers it without hiding it.

function learnE2EHeader(sender, counter)
{
	const header = new Uint8Array(9);

	header[0] = e2ePeople[sender].code;
	new DataView(header.buffer).setBigUint64(1, BigInt(counter));

	return header;
}

// As in TLS 1.3: the 8-byte counter is XORed into the last 8 bytes of the 12-byte nonce base

function learnE2ENonce(iv, counter)
{
	const nonce = iv.slice();
	const count = new Uint8Array(8);

	new DataView(count.buffer).setBigUint64(0, BigInt(counter));

	for (let i = 0; i < 8; i++) {nonce[4 + i] ^= count[i]}

	return nonce;
}

async function learnE2ESealWith(keys, sender, counter, text)
{
	const header = learnE2EHeader(sender, counter);
	const sealed = await learnE2ESubtle().encrypt(
		{ name: 'AES-GCM', iv: learnE2ENonce(keys.iv, counter), additionalData: header, tagLength: 128 },
		keys.aes, learnE2EBytes(text));

	return learnE2EConcat([header, new Uint8Array(sealed)]);
}

async function learnE2EOpenWith(keys, wire)
{
	const counter = Number(new DataView(wire.buffer, wire.byteOffset + 1, 8).getBigUint64(0));
	const plain = await learnE2ESubtle().decrypt(
		{ name: 'AES-GCM', iv: learnE2ENonce(keys.iv, counter), additionalData: wire.slice(0, 9), tagLength: 128 },
		keys.aes, wire.slice(9));

	return learnE2EText(new Uint8Array(plain));
}

async function learnE2ESeal(sender, text)
{
	const direction = e2ePeople[sender].direction;
	const counter = e2eState.send[direction]++;
	const wire = await learnE2ESealWith(e2eState[sender].keys[direction], sender, counter, text);

	return { sender: sender, direction: direction, counter: counter, wire: wire };
}

// The receiver, with its own keys: who sent it, does the tag check out, is the counter new. Only then the words.

async function learnE2EOpen(receiver, wire)
{
	const result = { ok: false };

	if (wire.length < 9 + 16) {result.reason = 'short'; return result}

	const sender = (wire[0] == 1 ? 'alice' : (wire[0] == 2 ? 'bob' : undefined));

	if (sender == undefined || sender == receiver) {result.reason = 'sender'; return result}

	const direction = e2ePeople[sender].direction;

	result.counter = Number(new DataView(wire.buffer, wire.byteOffset + 1, 8).getBigUint64(0));

	try
	{
		result.text = await learnE2EOpenWith(e2eState[receiver].keys[direction], wire);
	}
	catch (error)
	{
		result.reason = 'tag';
		return result;
	}

	if (result.counter <= e2eState.seen[direction])
	{
		result.reason = 'replay';
		result.text = undefined;
		return result;
	}

	e2eState.seen[direction] = result.counter;
	result.ok = true;

	return result;
}

function learnE2EPacket(wire, changed)
{
	const html = [];

	for (let i = 0; i < wire.length; i++)
	{
		const part = (i < 9 ? 'ph' : (i < wire.length - 16 ? 'pc' : 'pt'));
		const isChanged = (changed != undefined && (changed == 8 ? (i >= 1 && i < 9) : i == changed));

		html.push('<span class="e2e-', part, (isChanged ? ' e2e-px' : ''), '">', learnE2EByteHex(wire[i]), '</span>');
	}

	return html.join('');
}

// STEP 6 | EVE IN THE MIDDLE

function learnE2EMitm()
{
	const root = document.querySelector('[data-e2e-step="mitm"]');

	if (root == null || e2eState.alice == undefined) {return}

	const run = ++e2eRun.mitm;
	const signed = (e2eState.mitm == 'signed');
	const size = e2eSize[e2eState.cipher].key;
	const alice = e2eState.alice;
	const bob = e2eState.bob;
	const message = e2eState.compose.alice;

	(async function ()
	{
		// A fresh handshake. Eve makes two key pairs of her own: E₁ for Bob, E₂ for Alice.

		const a = await learnE2EEphemeral();
		const b = await learnE2EEphemeral();
		const e1 = await learnE2EEphemeral();
		const e2 = await learnE2EEphemeral();

		const out = { signed: signed, A: a.publicRaw, B: b.publicRaw, E1: e1.publicRaw, E2: e2.publicRaw };

		// What each of them thinks the handshake was

		out.aliceSaw = await learnE2ESHA256(learnE2EConcat([a.publicRaw, e2.publicRaw]));
		out.bobSaw = await learnE2ESHA256(learnE2EConcat([e1.publicRaw, b.publicRaw]));

		if (signed)
		{
			// Bob signs the keys he saw (E₁ and B). Alice checks that signature against the keys she saw (A and E₂).

			out.bobSignature = await learnE2ESign(bob.identity.privateKey, learnE2ETranscript('bob', e1.publicRaw, b.publicRaw));
			out.aliceChecks = await learnE2EVerify(bob.identity.publicRaw, out.bobSignature, learnE2ETranscript('bob', a.publicRaw, e2.publicRaw));

			// Even passing B through unchanged fails: Bob's signature covers E₁, and Alice sent A

			out.aliceChecksPassThrough = await learnE2EVerify(bob.identity.publicRaw, out.bobSignature, learnE2ETranscript('bob', a.publicRaw, b.publicRaw));

			return out;
		}

		// No signatures, so nothing is checked. Each derives a secret with whatever key arrived.

		out.aliceSecret = await learnE2EAgree(a.privateKey, e2.publicRaw);
		out.eveWithAlice = await learnE2EAgree(e2.privateKey, a.publicRaw);
		out.bobSecret = await learnE2EAgree(b.privateKey, e1.publicRaw);
		out.eveWithBob = await learnE2EAgree(e1.privateKey, b.publicRaw);

		const keysAlice = await learnE2EDerive(out.aliceSecret, out.aliceSaw, e2eState.label, size);
		const keysEveAlice = await learnE2EDerive(out.eveWithAlice, out.aliceSaw, e2eState.label, size);
		const keysBob = await learnE2EDerive(out.bobSecret, out.bobSaw, e2eState.label, size);
		const keysEveBob = await learnE2EDerive(out.eveWithBob, out.bobSaw, e2eState.label, size);

		// Alice sends; Eve opens it with Alice's key, changes it, seals it with Bob's key; Bob opens it

		out.message = message;
		out.wireAlice = await learnE2ESealWith(keysAlice.ab, 'alice', 0, message);
		out.eveReads = await learnE2EOpenWith(keysEveAlice.ab, out.wireAlice);
		out.eveWrites = learnE2EEveEdit(out.eveReads);
		out.wireEve = await learnE2ESealWith(keysEveBob.ab, 'alice', 0, out.eveWrites);

		try
		{
			out.bobReads = await learnE2EOpenWith(keysBob.ab, out.wireEve);
		}
		catch (error)
		{
			out.bobReads = undefined;
		}

		return out;
	})()
	.then(function (out)
	{
		if (run != e2eRun.mitm) {return}

		learnE2EFill(root, 'sequence', learnE2EMitmSVG(out));
		learnE2EFill(root, 'caption', (out.signed
			? 'Eve swaps both keys. Bob\'s signature covers the keys he saw, so it fails for Alice, and she stops.'
			: 'With nothing signed, Eve runs one handshake with Alice and another with Bob, and sits between them.'));

		learnE2EFill(root, 'story', (out.signed ? learnE2EMitmSignedHTML(out) : learnE2EMitmUnsignedHTML(out)));
	})
	.catch(function (error)
	{
		if (run != e2eRun.mitm) {return}

		learnE2EFill(root, 'story', learnE2EProblem(error));
	});
}

// Eve changes the first number she finds (6pm becomes 9pm), or adds a change of plan

function learnE2EEveEdit(text)
{
	if (/\d+/.test(text))
	{
		return text.replace(/\d+/, function (n) {return String(Number(n) + 3)});
	}

	return 'Change of plan: ' + text;
}

function learnE2ERow(label, value)
{
	return '<div class="" style="' + e2eStyle.label + '">' + label + '</div>' +
		'<div style="' + e2eStyle.value + '" class="mb-1">' + value + '</div>';
}

function learnE2EMitmSignedHTML(out)
{
	return [
		learnE2ERow('① Alice sends A', learnE2EHex(out.A, 4)),
		learnE2ERow('Eve passes Bob E₁, her own key, instead', learnE2EHex(out.E1, 4)),
		learnE2ERow('② Bob sends B, and signs the keys he saw: E₁ and B', learnE2EHex(out.bobSignature, 4)),
		learnE2ERow('Eve passes Alice E₂ instead of B, with Bob\'s signature', learnE2EHex(out.E2, 4)),
		learnE2ERow('Alice checks Bob\'s signature against the keys she saw: A and E₂',
			learnE2EVerdict(out.aliceChecks, 'Valid, which should not happen.', 'Not valid: Bob signed E₁ and B, and Alice has never seen E₁.') +
			'<br>Alice stops. No secret is agreed and no message is sent.'),
		learnE2ERow('Could Eve pass B through unchanged?',
			learnE2EVerdict(out.aliceChecksPassThrough, 'Valid, which should not happen.', 'No: the signature still covers E₁, not A.') +
			'<br>To fool Alice she needs Bob\'s signature over A and E₂, and only Bob\'s private identity key can make one.'),
		learnE2ERow('What each saw of the handshake: SHA-256 of the two keys, first 8 bytes',
			'<span class="e2e-who-a">Alice</span> ' + learnE2EHex(out.aliceSaw.slice(0, 8), 2) + '<br>' +
			'<span class="e2e-who-b">Bob</span> ' + learnE2EHex(out.bobSaw.slice(0, 8), 2) + '<br>' +
			'Different. The signatures compare these for them.')
	].join('');
}

function learnE2EMitmUnsignedHTML(out)
{
	const same = function (x, y) {return learnE2EHex(x) == learnE2EHex(y)};

	return [
		learnE2ERow('① Alice sends A; Eve passes Bob E₁ instead', learnE2EHex(out.E1, 4)),
		learnE2ERow('② Bob sends B; Eve passes Alice E₂ instead', learnE2EHex(out.E2, 4)),
		learnE2ERow('Nothing is signed', 'So nothing can be checked. Alice and Bob each accept whatever key arrives.'),
		learnE2ERow('Alice\'s secret, X25519(a, E₂), and Eve\'s copy, X25519(e₂, A)',
			learnE2EHex(out.aliceSecret.slice(0, 8), 4) + '… ' + learnE2EVerdict(same(out.aliceSecret, out.eveWithAlice), 'Eve has it.', 'Different.')),
		learnE2ERow('Bob\'s secret, X25519(b, E₁), and Eve\'s copy, X25519(e₁, B)',
			learnE2EHex(out.bobSecret.slice(0, 8), 4) + '… ' + learnE2EVerdict(same(out.bobSecret, out.eveWithBob), 'Eve has this one too.', 'Different.')),
		learnE2ERow('Alice sends, sealed with her key', '“' + learnE2EEscape(out.message) + '”'),
		learnE2ERow('Eve opens it with her copy of Alice\'s key', '<span class="e2e-who-e">“' + learnE2EEscape(out.eveReads) + '”</span>'),
		learnE2ERow('Eve changes it and seals it again with her copy of Bob\'s key', '<span class="e2e-who-e">“' + learnE2EEscape(out.eveWrites) + '”</span>'),
		learnE2ERow('Bob opens it',
			(out.bobReads == undefined
				? '<span class="text-danger">' + e2eStyle.fail + ' Refused.</span>'
				: '<span class="text-danger">' + e2eStyle.pass + ' The tag checks out.</span> Bob reads “' + learnE2EEscape(out.bobReads) + '”, and has no way to tell.')),
		learnE2ERow('What each saw of the handshake: SHA-256 of the two keys, first 8 bytes',
			'<span class="e2e-who-a">Alice</span> ' + learnE2EHex(out.aliceSaw.slice(0, 8), 2) + '<br>' +
			'<span class="e2e-who-b">Bob</span> ' + learnE2EHex(out.bobSaw.slice(0, 8), 2) + '<br>' +
			'Different. Reading these out to each other on a call would expose Eve: that is how ZRTP\'s short authentication strings protect voice calls.')
	].join('');
}

// WEB CRYPTO

function learnE2ESubtle()
{
	if (window.crypto == undefined || window.crypto.subtle == undefined)
	{
		throw new Error('Web Crypto is only available on https:// pages.');
	}

	return window.crypto.subtle;
}

// Ed25519 or X25519 missing: say which browsers have them

function learnE2ESupport(error)
{
	if (error != undefined && error.name == 'NotSupportedError')
	{
		return new Error('This browser\'s Web Crypto has no Ed25519 or X25519. They are in Chrome and Edge 137+, Firefox 130+ and Safari 17+.');
	}

	return error;
}

async function learnE2EIdentity()
{
	try
	{
		// Non-extractable: the page can sign with the private key, but never read it

		const pair = await learnE2ESubtle().generateKey({ name: 'Ed25519' }, false, ['sign', 'verify']);
		const publicRaw = new Uint8Array(await learnE2ESubtle().exportKey('raw', pair.publicKey));

		return { privateKey: pair.privateKey, publicRaw: publicRaw };
	}
	catch (error)
	{
		throw learnE2ESupport(error);
	}
}

async function learnE2EEphemeral()
{
	try
	{
		const pair = await learnE2ESubtle().generateKey({ name: 'X25519' }, false, ['deriveBits']);
		const publicRaw = new Uint8Array(await learnE2ESubtle().exportKey('raw', pair.publicKey));

		return { privateKey: pair.privateKey, publicRaw: publicRaw };
	}
	catch (error)
	{
		throw learnE2ESupport(error);
	}
}

async function learnE2ESign(privateKey, data)
{
	return new Uint8Array(await learnE2ESubtle().sign({ name: 'Ed25519' }, privateKey, data));
}

async function learnE2EVerify(publicRaw, signature, data)
{
	const key = await learnE2ESubtle().importKey('raw', publicRaw, { name: 'Ed25519' }, false, ['verify']);

	return learnE2ESubtle().verify({ name: 'Ed25519' }, key, signature, data);
}

async function learnE2EAgree(privateKey, peerRaw)
{
	if (privateKey == undefined) {throw new Error('This X25519 private key was deleted in step 4. Click Exchange Keys to start a new handshake.')}

	const peer = await learnE2ESubtle().importKey('raw', peerRaw, { name: 'X25519' }, true, []);

	return new Uint8Array(await learnE2ESubtle().deriveBits({ name: 'X25519', public: peer }, privateKey, 256));
}

async function learnE2ESHA256(data)
{
	return new Uint8Array(await learnE2ESubtle().digest('SHA-256', data));
}

async function learnE2EHMAC(keyBytes, data)
{
	const key = await learnE2ESubtle().importKey('raw', keyBytes, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);

	return new Uint8Array(await learnE2ESubtle().sign('HMAC', key, data));
}

// HKDF (RFC 5869), written out with HMAC-SHA256.
// Extract: PRK = HMAC(salt, secret). Expand: T(1) = HMAC(PRK, info ‖ 01), T(2) = HMAC(PRK, T(1) ‖ info ‖ 02) ...

async function learnE2EExpand(prk, info, length)
{
	const blocks = [];
	let previous = new Uint8Array(0);

	for (let i = 1; blocks.length * 32 < length; i++)
	{
		previous = await learnE2EHMAC(prk, learnE2EConcat([previous, info, new Uint8Array([i])]));
		blocks.push(previous);
	}

	return learnE2EConcat(blocks).slice(0, length);
}

async function learnE2EDerive(secret, salt, label, keyBytes)
{
	const prk = await learnE2EHMAC(salt, secret);
	const keys = { prk: prk };

	for (const direction of ['ab', 'ba'])
	{
		const info = learnE2EBytes(label + ' ' + e2eDirection[direction].info);
		const okm = await learnE2EExpand(prk, info, keyBytes + 12);
		const key = okm.slice(0, keyBytes);

		keys[direction] =
		{
			info: info,
			okm: okm,
			key: key,
			iv: okm.slice(keyBytes),
			aes: await learnE2ESubtle().importKey('raw', key, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt'])
		};
	}

	return keys;
}

async function learnE2EHKDFBrowser(secret, salt, info, length)
{
	const key = await learnE2ESubtle().importKey('raw', secret, 'HKDF', false, ['deriveBits']);

	return new Uint8Array(await learnE2ESubtle().deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: salt, info: info }, key, length * 8));
}

// THE SMALL CURVE (as on the Ed25519 tab)

function learnE2EMod(value, modulus)
{
	return ((value % modulus) + modulus) % modulus;
}

function learnE2EInverse(value, modulus)
{
	// value^(modulus - 2) mod modulus (Fermat's little theorem)

	let result = 1;
	let base = learnE2EMod(value, modulus);
	let exponent = modulus - 2;

	while (exponent > 0)
	{
		if (exponent & 1) {result = (result * base) % modulus}
		base = (base * base) % modulus;
		exponent = exponent >> 1;
	}

	return result;
}

function learnE2EToyAdd(P, Q)
{
	const p = e2eToy.p;
	const t = (((e2eToy.d * P.x) % p) * ((Q.x * P.y) % p) % p) * Q.y % p;

	// x = (x1.y2 + y1.x2) / (1 + d.x1.x2.y1.y2)     y = (y1.y2 + x1.x2) / (1 - d.x1.x2.y1.y2)

	return {
		x: learnE2EMod(((P.x * Q.y) + (P.y * Q.x)) * learnE2EInverse(1 + t, p), p),
		y: learnE2EMod(((P.y * Q.y) + (P.x * Q.x)) * learnE2EInverse(1 - t, p), p)
	};
}

function learnE2EToyMultiply(k, P)
{
	// Double-and-add, the way X25519 multiplies (it uses a ladder, but the result is the same)

	let result = { x: 0, y: 1 };
	let addend = P;

	k = learnE2EMod(k, e2eToy.l);

	while (k > 0)
	{
		if (k & 1) {result = learnE2EToyAdd(result, addend)}
		addend = learnE2EToyAdd(addend, addend);
		k = k >> 1;
	}

	return result;
}

function learnE2EToyInit()
{
	if (e2eToyPoints != undefined) {return}

	const p = e2eToy.p;

	e2eToyPoints = [];

	for (let x = 0; x < p; x++)
	{
		for (let y = 0; y < p; y++)
		{
			const xx = (x * x) % p;
			const yy = (y * y) % p;

			if (learnE2EMod(yy - xx - 1 - (((e2eToy.d * xx) % p) * yy), p) == 0)
			{
				e2eToyPoints.push({ x: x, y: y });
			}
		}
	}

	e2eToyMultiples = [{ x: 0, y: 1 }];

	for (let k = 1; k < e2eToy.l; k++)
	{
		e2eToyMultiples.push(learnE2EToyAdd(e2eToyMultiples[k - 1], e2eToy.base));
	}
}

function learnE2EPoint(point)
{
	return '(' + point.x + ', ' + point.y + ')';
}

// PICTURES

function learnE2EHexagon(radius)
{
	let points = [];

	for (let corner = 0; corner < 6; corner++)
	{
		const theta = ((corner * 60) - 90) * Math.PI / 180;
		points.push((radius * Math.cos(theta)).toFixed(1) + ',' + (radius * Math.sin(theta)).toFixed(1));
	}

	return points.join(' ');
}

const e2eFont = 'font-family="JetBrains Mono, monospace"';
const e2eHalo = 'paint-order="stroke" stroke="#1d1528" stroke-width="3" stroke-linejoin="round"';

function learnE2EMark(x, y, ok)
{
	if (ok == undefined) {return ''}

	return '<g transform="translate(' + x + ' ' + y + ')">' +
		'<circle r="8" fill="' + (ok ? e2eColour.pass : e2eColour.fail) + '"/>' +
		(ok
			? '<path d="M-3.6 0.2 -1 2.8 3.8 -2.4" fill="none" stroke="#1d1528" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>'
			: '<path d="M-3 -3 3 3M3 -3 -3 3" fill="none" stroke="#1d1528" stroke-width="1.9" stroke-linecap="round"/>') +
		'</g>';
}

function learnE2EPerson(x, y, name, colour, note)
{
	return '<g transform="translate(' + x + ' ' + y + ')">' +
		'<polygon points="' + learnE2EHexagon(13) + '" fill="' + colour + '"/>' +
		'<text ' + e2eFont + ' font-size="12" font-weight="500" fill="#1d1528" text-anchor="middle" y="4">' + name.charAt(0) + '</text>' +
		'<text ' + e2eFont + ' font-size="12" font-weight="500" fill="' + colour + '" text-anchor="middle" y="31">' + name + '</text>' +
		(note == undefined ? '' : '<text ' + e2eFont + ' font-size="9.5" fill="' + e2eColour.text + '" text-anchor="middle" y="45">' + note + '</text>') +
		'</g>';
}

// Step 1: Alice, the network (and Eve), Bob

function learnE2ECastSVG()
{
	const fp = function (person) {return (person == undefined ? '' : learnE2EHex(person.fingerprint.slice(0, 4)))};

	return [
		'<svg viewBox="0 0 360 132" role="img" aria-label="Alice and Bob, with Eve on the network between them">',
			'<line x1="64" y1="44" x2="296" y2="44" stroke="', e2eColour.line, '" stroke-width="1.5" stroke-dasharray="4 5"/>',
			'<text ', e2eFont, ' font-size="9.5" fill="', e2eColour.text, '" x="122" y="34" text-anchor="middle">the network</text>',
			'<text ', e2eFont, ' font-size="9.5" fill="', e2eColour.text, '" x="238" y="34" text-anchor="middle">the network</text>',
			learnE2EPerson(44, 44, 'Alice', e2eColour.alice, (e2eState.alice == undefined ? 'Ed25519' : 'key ' + fp(e2eState.alice))),
			learnE2EPerson(180, 44, 'Eve', e2eColour.eve, 'sees and can change'),
			learnE2EPerson(316, 44, 'Bob', e2eColour.bob, (e2eState.bob == undefined ? 'Ed25519' : 'key ' + fp(e2eState.bob))),
			'<text ', e2eFont, ' font-size="9.5" fill="', e2eColour.text, '" x="180" y="102" text-anchor="middle">everything sent</text>',
			'<text ', e2eFont, ' font-size="9.5" fill="', e2eColour.text, '" x="180" y="116" text-anchor="middle">Alice and Bob already trust each other\'s key</text>',
		'</svg>'
	].join('');
}

// A sequence of messages between two or three people

function learnE2ESequenceSVG(param)
{
	const lanes = param.lanes;
	const top = 30;
	const first = 92;
	const gap = 50;
	const height = first + (param.messages.length - 1) * gap + 30;

	const svg = ['<svg viewBox="0 0 360 ', height, '" role="img" aria-label="', param.label, '">'];

	lanes.forEach(function (lane)
	{
		svg.push('<line x1="', lane.x, '" y1="', (top + 36), '" x2="', lane.x, '" y2="', (height - 8), '" stroke="', e2eColour.line, '" stroke-dasharray="3 4"/>');
		svg.push(learnE2EPerson(lane.x, top, lane.name, lane.colour));
	});

	param.messages.forEach(function (message, index)
	{
		const y = first + index * gap;
		const from = lanes[message.from].x;
		const to = lanes[message.to].x;
		const s = (to > from ? 1 : -1);
		const x1 = from + 6 * s;
		const x2 = to - (message.ok == undefined ? 6 : 14) * s;

		svg.push(
			'<line x1="', x1, '" y1="', y, '" x2="', (x2 - 6 * s), '" y2="', y, '" stroke="', message.colour, '" stroke-width="1.8"',
				(message.dashed ? ' stroke-dasharray="5 4"' : ''), '/>',
			'<polygon points="', x2, ',', y, ' ', (x2 - 8 * s), ',', (y - 4.5), ' ', (x2 - 8 * s), ',', (y + 4.5), '" fill="', message.colour, '"/>',
			'<text ', e2eFont, ' font-size="11" fill="', message.colour, '" ', e2eHalo, ' x="', ((from + to) / 2), '" y="', (y - 8), '" text-anchor="middle">', message.label, '</text>',
			learnE2EMark(to, y, message.ok));
	});

	svg.push('</svg>');

	return svg.join('');
}

function learnE2EHelloSVG()
{
	const hello = e2eState.hello;

	return learnE2ESequenceSVG(
	{
		label: 'Alice sends A; Bob sends B and his signature over A and B; Alice sends her signature over A and B',
		lanes:
		[
			{ x: 44, name: 'Alice', colour: e2eColour.alice },
			{ x: 316, name: 'Bob', colour: e2eColour.bob }
		],
		messages:
		[
			{ from: 0, to: 1, label: '① A', colour: e2eColour.alice },
			{ from: 1, to: 0, label: '② B + Bob signs (A, B)', colour: e2eColour.bob, ok: (hello == undefined ? undefined : hello.aliceChecks) },
			{ from: 0, to: 1, label: '③ Alice signs (A, B)', colour: e2eColour.alice, ok: (hello == undefined ? undefined : hello.bobChecks) }
		]
	});
}

function learnE2EMitmSVG(out)
{
	const lanes =
	[
		{ x: 40, name: 'Alice', colour: e2eColour.alice },
		{ x: 180, name: 'Eve', colour: e2eColour.eve },
		{ x: 320, name: 'Bob', colour: e2eColour.bob }
	];

	const messages =
	[
		{ from: 0, to: 1, label: 'A', colour: e2eColour.alice },
		{ from: 1, to: 2, label: 'E₁', colour: e2eColour.eve },
		{ from: 2, to: 1, label: (out.signed ? 'B + sig(E₁, B)' : 'B'), colour: e2eColour.bob },
		{ from: 1, to: 0, label: (out.signed ? 'E₂ + sig(E₁, B)' : 'E₂'), colour: e2eColour.eve, ok: (out.signed ? out.aliceChecks : undefined) }
	];

	if (!out.signed)
	{
		messages.push({ from: 0, to: 1, label: 'sealed', colour: e2eColour.alice, dashed: true });
		messages.push({ from: 1, to: 2, label: 'read, changed', colour: e2eColour.eve, dashed: true, ok: (out.bobReads != undefined) });
	}

	return learnE2ESequenceSVG(
	{
		label: (out.signed
			? 'Eve swaps A for E1 and B for E2; Bob\'s signature covers E1 and B, so Alice\'s check fails'
			: 'Eve swaps A for E1 and B for E2, then reads and changes Alice\'s message before Bob reads it'),
		lanes: lanes,
		messages: messages
	});
}

// Step 4: Extract, then Expand twice

function learnE2EHKDFSVG()
{
	const box = function (x, y, w, colour, title, note)
	{
		return '<g transform="translate(' + x + ' ' + y + ')">' +
			'<rect width="' + w + '" height="40" rx="9" fill="rgba(255,255,255,.05)" stroke="' + colour + '" stroke-width="1.4"/>' +
			'<text ' + e2eFont + ' font-size="11.5" font-weight="500" fill="' + colour + '" x="' + (w / 2) + '" y="17" text-anchor="middle">' + title + '</text>' +
			'<text ' + e2eFont + ' font-size="9.5" fill="' + e2eColour.text + '" x="' + (w / 2) + '" y="31" text-anchor="middle">' + note + '</text>' +
			'</g>';
	};

	const arrow = function (points, colour)
	{
		const last = points[points.length - 1];
		const before = points[points.length - 2];
		const dx = Math.sign(last[0] - before[0]);
		const dy = Math.sign(last[1] - before[1]);

		return '<polyline points="' + points.map(function (p) {return p.join(',')}).join(' ') + '" fill="none" stroke="' + colour + '" stroke-width="1.4"/>' +
			'<polygon points="' + last[0] + ',' + last[1] + ' ' +
				(last[0] - 7 * dx - 4 * dy) + ',' + (last[1] - 7 * dy - 4 * dx) + ' ' +
				(last[0] - 7 * dx + 4 * dy) + ',' + (last[1] - 7 * dy + 4 * dx) + '" fill="' + colour + '"/>';
	};

	const size = e2eSize[e2eState.cipher].key;

	return [
		'<svg viewBox="0 0 360 232" role="img" aria-label="The secret and salt go into Extract, giving PRK; Expand with two labels gives a key and nonce base for each direction">',
			box(8, 14, 96, e2eColour.shared, 'secret', '32 bytes'),
			box(132, 14, 96, e2eColour.base, 'Extract', 'HMAC(salt, ·)'),
			box(256, 14, 96, e2eColour.base, 'PRK', '32 bytes'),
			arrow([[104, 34], [130, 34]], e2eColour.line),
			arrow([[228, 34], [254, 34]], e2eColour.line),
			arrow([[304, 54], [304, 76], [94, 76], [94, 98]], e2eColour.line),
			arrow([[304, 76], [266, 76], [266, 98]], e2eColour.line),
			box(16, 100, 156, e2eColour.alice, 'Expand', '“… alice to bob”'),
			box(188, 100, 156, e2eColour.bob, 'Expand', '“… bob to alice”'),
			arrow([[94, 140], [94, 168]], e2eColour.alice),
			arrow([[266, 140], [266, 168]], e2eColour.bob),
			box(16, 170, 156, e2eColour.alice, 'key ‖ iv', size + ' + 12 bytes'),
			box(188, 170, 156, e2eColour.bob, 'key ‖ iv', size + ' + 12 bytes'),
			'<text ', e2eFont, ' font-size="9.5" fill="', e2eColour.text, '" x="94" y="226" text-anchor="middle">Alice sends with these</text>',
			'<text ', e2eFont, ' font-size="9.5" fill="', e2eColour.text, '" x="266" y="226" text-anchor="middle">Bob sends with these</text>',
		'</svg>'
	].join('');
}

// Step 3: the 296 points of the small curve, the 37 multiples of G in orange, some of them marked

function learnE2ECloudSVG(param)
{
	const p = e2eToy.p;
	const small = e2eFont + ' font-size="9" fill="' + e2eColour.text + '"';

	const X = function (point) {return point.x};
	const Y = function (point) {return (p - 1) - point.y};

	let svg =
	[
		'<svg viewBox="-28 -12 334 334" role="img" aria-label="', param.label, '">',
			'<rect x="-4" y="-4" width="', (p + 7), '" height="', (p + 7), '" rx="6" fill="none" stroke="', e2eColour.faint, '"/>',
			'<text ', small, ' x="0" y="', (p + 16), '" text-anchor="middle">0</text>',
			'<text ', small, ' x="', (p - 1), '" y="', (p + 16), '" text-anchor="middle">', (p - 1), '</text>',
			'<text ', small, ' x="', ((p - 1) / 2), '" y="', (p + 16), '" text-anchor="middle">x</text>',
			'<text ', small, ' x="-8" y="3" text-anchor="end">', (p - 1), '</text>',
			'<text ', small, ' x="-8" y="', ((p - 1) / 2 + 3), '" text-anchor="end">y</text>'
	];

	e2eToyPoints.forEach(function (point)
	{
		svg.push('<circle cx="', X(point), '" cy="', Y(point), '" r="1.6" fill="rgba(255,255,255,.36)"/>');
	});

	e2eToyMultiples.forEach(function (point)
	{
		svg.push('<circle cx="', X(point), '" cy="', Y(point), '" r="2.6" fill="', e2eColour.curve, '" fill-opacity=".7"/>');
	});

	// Markers that share a point share a label

	let markers = [];

	param.markers.forEach(function (marker)
	{
		const same = markers.find(function (other)
		{
			return (other.point.x == marker.point.x && other.point.y == marker.point.y && other.ring == marker.ring);
		});

		if (same == undefined)
		{
			markers.push(Object.assign({}, marker));
		}
		else
		{
			same.label = [same.label, marker.label].join(' = ');
		}
	});

	markers.forEach(function (marker)
	{
		const x = X(marker.point);
		const y = Y(marker.point);
		const left = (x > p * 0.68);
		const below = (y < 26);

		svg.push('<g transform="translate(', x, ' ', y, ')">');

		if (marker.ring)
		{
			svg.push('<circle r="10.5" fill="none" stroke="', marker.colour, '" stroke-width="2.2"/>');
		}
		else
		{
			svg.push('<polygon points="', learnE2EHexagon(7), '" fill="', marker.colour, '" stroke="', e2eColour.ink, '" stroke-width="1.6"/>');
		}

		svg.push(
			'<text ', e2eFont, ' font-size="11" font-weight="500" fill="', marker.colour, '" ', e2eHalo,
				' x="', (left ? -13 : 13), '" y="', (marker.ring ? (below ? 26 : -15) : (below ? 12 : -6)), '"',
				' text-anchor="', (left ? 'end' : 'start'), '">', marker.label, '</text>');

		svg.push('</g>');
	});

	svg.push('</svg>');

	return svg.join('');
}

// UTIL

function learnE2EPill(name, value, text, current)
{
	return '<label><input type="radio" name="learn-cryptography-e2e-' + name + '" value="' + value + '" data-e2e-input="' + name + '"' +
		(value == current ? ' checked' : '') + '><span>' + text + '</span></label>';
}

function learnE2EVerdict(ok, yes, no)
{
	return (ok
		? '<span class="text-success">' + e2eStyle.pass + ' ' + yes + '</span>'
		: '<span class="text-danger">' + e2eStyle.fail + ' ' + no + '</span>');
}

function learnE2EProblem(error)
{
	return '<span class="text-danger">' + e2eStyle.fail + ' ' + learnE2EEscape(error == undefined ? 'Something went wrong.' : (error.message || error.name)) + '</span>';
}

function learnE2EFill(root, role, html)
{
	const element = root.querySelector('[data-role="' + role + '"]');

	if (element != null) {element.innerHTML = html}
}

function learnE2EClear(selector)
{
	const view = document.querySelector(selector);

	if (view != null) {view.innerHTML = ''}
}

function learnE2EByteHex(b)
{
	return b.toString(16).padStart(2, '0');
}

function learnE2EHex(bytes, group)
{
	const hex = Array.from(bytes).map(learnE2EByteHex);

	if (group == undefined) {return hex.join('')}

	const groups = [];

	for (let i = 0; i < hex.length; i += group)
	{
		groups.push(hex.slice(i, i + group).join(''));
	}

	return groups.join(' ');
}

function learnE2EConcat(parts)
{
	const out = new Uint8Array(parts.reduce(function (total, part) {return total + part.length}, 0));
	let at = 0;

	parts.forEach(function (part) {out.set(part, at); at += part.length});

	return out;
}

function learnE2EBytes(text)
{
	return new TextEncoder().encode(text);
}

function learnE2EText(bytes)
{
	return new TextDecoder('utf-8', { fatal: false }).decode(bytes);
}

function learnE2EEscape(text)
{
	return String(text)
		.replace(/&/g, '&amp;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;')
		.replace(/"/g, '&quot;');
}

// EVENTS

document.addEventListener('input', function (event)
{
	const name = (event.target.getAttribute == undefined ? null : event.target.getAttribute('data-e2e-input'));

	if (name == null) {return}

	const value = event.target.value;

	if (name == 'toyA' || name == 'toyB')
	{
		e2eState[name] = Number(value);
		learnE2EToyUpdate();
	}

	if (name == 'label')
	{
		// A new label: new keys, so the conversation starts again

		e2eState.label = value;
		learnE2EChatReset();
		learnE2EClear('#learn-cryptography-e2e-chat-view');
		learnE2EKeys();
	}

	if (name == 'compose-alice' || name == 'compose-bob')
	{
		e2eState.compose[name.split('-')[1]] = value;
	}

	if (name == 'eve')
	{
		e2eState.eve = value;
	}

	if (name == 'mitm')
	{
		e2eState.mitm = value;
		learnE2EMitm();
	}

	learnE2EStateSave();
});

document.addEventListener('click', function (event)
{
	if (event.target.closest == undefined) {return}

	const send = event.target.closest('[data-e2e-send]');

	if (send != null)
	{
		learnE2ESend(send.getAttribute('data-e2e-send'));
		return;
	}

	const action = event.target.closest('[data-e2e-action]');

	if (action != null && action.getAttribute('data-e2e-action') == 'replay')
	{
		learnE2EReplay();
	}
});

document.addEventListener('keydown', function (event)
{
	// Enter in a message box sends it

	if (event.key != 'Enter' || event.target.getAttribute == undefined) {return}

	const name = event.target.getAttribute('data-e2e-input');

	if (name == 'compose-alice' || name == 'compose-bob')
	{
		event.preventDefault();
		learnE2ESend(name.split('-')[1]);
	}
});
