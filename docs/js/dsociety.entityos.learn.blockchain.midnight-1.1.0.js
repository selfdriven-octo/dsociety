import { EntityOS } from '/js/entityos.module.class-1.0.0.js';

const eos = new EntityOS();

// dSOCIETY | LEARN-BY-EXAMPLE | MIDNIGHT NETWORK

// Getting a "foot-hold" on Midnight: public ledger state, private state that stays with you,
// and a zero-knowledge proof that connects them.

// Modelled on Midnight's bulletin board example (bboard.compact):
//   - anyone can post when the board is vacant
//   - only the poster can take the post down
//   - the ledger stores a poster key derived from a secret and the board's instance,
//     so nobody can tell who posted, or link two posts by the same person

// In Midnight the circuit is compiled to a zk-SNARK and the proof is made by a local proof server.
// Here the poster key is an elliptic-curve public key (secp256k1, via elliptic.js loaded by the layout),
// and the proof is a Schnorr proof of knowledge - the simplest zero-knowledge proof - so it runs in a few lines.
// Nothing is sent to any network.

// The optional wallet step uses the Midnight DApp Connector API v4 (window.midnight).
// https://docs.midnight.network/api-reference/dapp-connector/type-aliases/WalletConnectedAPI

// 1.1.0
// - Wallet: shows what is in the wallet - NIGHT, other unshielded tokens, shielded tokens, DUST (with its cap),
//   all three addresses and recent transactions. Still read only.

// Code is free to use.
// It is only provided as to aid learning.

const mnStyle =
{
	panel: 'background-color:rgba(0,0,0,0.7); border-radius: 6px; padding:16px;',
	label: 'color:#e8d5cf;',
	value: 'font-family: PT Mono, monospace; font-size: 1rem; color:#baadab; word-break: normal; overflow-wrap: anywhere;',
	pre: 'font-family: PT Mono, monospace; font-size: 1rem; color:#baadab; white-space: pre; overflow-x: auto; word-break: normal;',
	pass: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>',
	fail: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>'
};

const mnCompact =
{
	post:
	[
		'witness localSecretKey(): Bytes<32>;',
		'',
		'export circuit post(newMessage: Opaque<"string">): [] {',
		'  assert(state == State.VACANT, "Attempted to post to an occupied board");',
		'  poster = disclose(publicKey(localSecretKey(), instance as Field as Bytes<32>));',
		'  message = disclose(some<Opaque<"string">>(newMessage));',
		'  state = State.OCCUPIED;',
		'}',
		'',
		'export circuit publicKey(sk: Bytes<32>, instance: Bytes<32>): Bytes<32> {',
		'  return persistentHash<Vector<3, Bytes<32>>>([pad(32, "bboard:pk:"), instance, sk]);',
		'}'
	].join('\n'),
	takeDown:
	[
		'export circuit takeDown(): Opaque<"string"> {',
		'  assert(state == State.OCCUPIED, "Attempted to take down post from an empty board");',
		'  assert(poster == publicKey(localSecretKey(), instance as Field as Bytes<32>),',
		'    "Attempted to take down post, but not the current poster");',
		'  const formerMsg = message.value;',
		'  state = State.VACANT;',
		'  instance.increment(1);',
		'  message = none<Opaque<"string">>();',
		'  return formerMsg;',
		'}'
	].join('\n')
};

// The board: public ledger state. Private state (secret keys) is kept separately, as on Midnight.

var mnLedger = {state: 'VACANT', message: undefined, instance: 1, poster: undefined};
var mnPrivate = {};
var mnEC;

eos.add(
[
	{
		name: 'learn-blockchain-midnight-post',
		code: function ()
		{
			console.log('Midnight | post()');

			if (!learnMidnightReady()) {return}

			var message = $('#learn-blockchain-midnight-message').val();
			if (message == undefined || message.trim() == '') {message = 'Rehumanise our society'}

			// Private state: one secret key for you, one for someone else who also uses the board.
			if (mnPrivate.owner == undefined)
			{
				mnPrivate.owner = learnMidnightRandomHex(32);
				mnPrivate.other = learnMidnightRandomHex(32);
			}

			var learnMidnightView = eos.view();

			learnMidnightView.add(
			[
				'<div style="', mnStyle.panel, '" class="w-md-100 mt-2 mb-4">',
					'<h4 class="fw-bold mb-3 mt-1">Step 1 | Private State (stays on this device)</h4>',
					'<div class="" style="', mnStyle.label, '">Your secret key · witness localSecretKey()</div>',
					'<div style="', mnStyle.value, '" class="mb-1">', mnPrivate.owner, '</div>',
					'<div class="" style="', mnStyle.label, '">Where it lives</div>',
					'<div style="', mnStyle.value, '" class="mb-1">',
						'With you. On Midnight, a contract\'s private state is held by each user\'s wallet and DApp, never on the ledger. ',
						'A witness is the contract\'s way of asking your device for it.',
					'</div>',
				'</div>'
			]);

			if (mnLedger.state == 'OCCUPIED')
			{
				learnMidnightView.add(
				[
					'<div style="', mnStyle.panel, '" class="w-md-100 mt-2 mb-4">',
						'<h4 class="fw-bold mb-3 mt-1">Step 2 | post() on Instance ', mnLedger.instance, '</h4>',
						'<div class="mb-1 fw-bold text-danger" style="display:flex; align-items:center; gap:8px;">',
							mnStyle.fail, 'Rejected: Attempted to post to an occupied board',
						'</div>',
						'<div style="', mnStyle.value, '" class="mb-1">',
							'The circuit\'s first assert failed, so no valid proof exists and nothing changes. Take the current post down first.',
						'</div>',
						'<div class="mt-2" style="', mnStyle.label, '">Public ledger</div>',
						'<pre style="', mnStyle.pre, '" class="mb-1">', learnMidnightEscape(learnMidnightLedgerText()), '</pre>',
					'</div>',
					learnMidnightTakeDownButton(),
					'<div id="learn-blockchain-midnight-takedown-view"></div>'
				]);

				learnMidnightView.render('#learn-blockchain-midnight-view');
				return;
			}

			// post(): derive this instance's poster key from the secret key, then publish only that.
			const instance = mnLedger.instance;
			const instanceKey = learnMidnightInstanceKey(mnPrivate.owner, instance);
			const poster = learnMidnightPublicKey(instanceKey);

			mnLedger.state = 'OCCUPIED';
			mnLedger.message = message;
			mnLedger.poster = poster;

			console.log({ledger: mnLedger});

			learnMidnightView.add(
			[
				'<div style="', mnStyle.panel, '" class="w-md-100 mt-2 mb-4">',
					'<h4 class="fw-bold mb-3 mt-1">Step 2 | post() on Instance ', instance, '</h4>',
					'<div class="" style="', mnStyle.label, '">Compact (from Midnight\'s bulletin board example)</div>',
					'<pre style="', mnStyle.pre, '" class="mb-1">', learnMidnightEscape(mnCompact.post), '</pre>',
					'<div class="mt-2" style="', mnStyle.label, '">Your device computes the poster key for this instance</div>',
					'<div style="', mnStyle.value, '" class="mb-1">',
						'key = SHA-256("bboard:sk:" ‖ instance ‖ secret key) mod n<br/>',
						'poster = key × G = ', poster,
					'</div>',
					'<div class="mt-2" style="', mnStyle.label, '">Public ledger (anyone can read)</div>',
					'<pre style="', mnStyle.pre, '" class="mb-1">', learnMidnightEscape(learnMidnightLedgerText()), '</pre>',
					'<div class="" style="', mnStyle.label, '">What the network learns</div>',
					'<div style="', mnStyle.value, '" class="mb-1">',
						'That someone posted this message, and a poster key it has never seen. ',
						'The key changes with every instance, so two posts by you cannot be linked. ',
						'disclose() marks exactly what may leave your device: here the poster key and the message.',
					'</div>',
				'</div>',
				learnMidnightTakeDownButton(),
				'<div id="learn-blockchain-midnight-takedown-view"></div>'
			]);

			learnMidnightView.render('#learn-blockchain-midnight-view');
		}
	},
	{
		name: 'learn-blockchain-midnight-takedown',
		code: function ()
		{
			console.log('Midnight | takeDown()');

			if (!learnMidnightReady()) {return}

			const actor = eos.get(
			{
				scope: 'learn-blockchain-midnight',
				context: 'actor',
				valueDefault: 'owner'
			});

			const isOwner = (actor != 'other');
			const actorLabel = (isOwner ? 'You (the poster)' : 'Someone else');

			var learnMidnightTakeDownView = eos.view();

			if (mnLedger.state != 'OCCUPIED')
			{
				learnMidnightTakeDownView.add(
				[
					'<div style="', mnStyle.panel, '" class="w-md-100 mt-2 mb-4">',
						'<h4 class="fw-bold mb-3 mt-1">Step 3 | takeDown()</h4>',
						'<div class="mb-1 fw-bold text-danger" style="display:flex; align-items:center; gap:8px;">',
							mnStyle.fail, 'Rejected: Attempted to take down post from an empty board',
						'</div>',
						'<div style="', mnStyle.value, '" class="mb-1">Post a new message first.</div>',
					'</div>'
				]);

				learnMidnightTakeDownView.render('#learn-blockchain-midnight-takedown-view');
				return;
			}

			const instance = mnLedger.instance;
			const poster = mnLedger.poster;

			// The prover only has their own secret key. Someone else derives a different instance key.
			const proverSecret = (isOwner ? mnPrivate.owner : mnPrivate.other);
			const proverKey = learnMidnightInstanceKey(proverSecret, instance);
			const proverPublic = learnMidnightPublicKey(proverKey);

			const proof = learnMidnightProve(proverKey, proverPublic, instance);
			const check = learnMidnightVerify(proof, poster, instance);

			console.log({actor: actor, proof: proof, check: check});

			learnMidnightTakeDownView.add(
			[
				'<div style="', mnStyle.panel, '" class="w-md-100 mt-2 mb-4">',
					'<h4 class="fw-bold mb-3 mt-1">Step 3 | takeDown() by ', actorLabel, '</h4>',
					'<div class="" style="', mnStyle.label, '">Compact</div>',
					'<pre style="', mnStyle.pre, '" class="mb-1">', learnMidnightEscape(mnCompact.takeDown), '</pre>',
					'<div class="mt-2" style="', mnStyle.label, '">The proof (all the network gets)</div>',
					'<div style="', mnStyle.value, '" class="mb-1">',
						'R = ', proof.R, '<br/>',
						's = ', proof.s,
					'</div>',
					'<div class="mt-2" style="', mnStyle.label, '">The network checks it against the poster on the ledger</div>',
					'<div style="', mnStyle.value, '" class="mb-1">',
						'c = SHA-256("bboard:takeDown" ‖ instance ‖ poster ‖ R) mod n<br/>',
						's × G == R + c × poster ?',
					'</div>',
					'<div class="mb-1 fw-bold ', (check.ok ? 'text-success' : 'text-danger'), '" style="display:flex; align-items:center; gap:8px;">',
						(check.ok ? mnStyle.pass + 'Accepted: the prover knows the key behind the poster' : mnStyle.fail + 'Rejected: Attempted to take down post, but not the current poster'),
					'</div>'
			]);

			if (check.ok)
			{
				const formerMessage = mnLedger.message;

				mnLedger.state = 'VACANT';
				mnLedger.instance = mnLedger.instance + 1;
				mnLedger.message = undefined;
				mnLedger.poster = undefined;

				learnMidnightTakeDownView.add(
				[
					'<div class="mt-2" style="', mnStyle.label, '">Returned</div>',
					'<div style="', mnStyle.value, '" class="mb-1">', learnMidnightEscape(formerMessage), '</div>',
					'<div class="mt-2" style="', mnStyle.label, '">Public ledger now</div>',
					'<pre style="', mnStyle.pre, '" class="mb-1">', learnMidnightEscape(learnMidnightLedgerText()), '</pre>',
					'<div style="', mnStyle.value, '" class="mb-1">',
						'The secret key never left your device, and the ledger still cannot say who you are. ',
						'The instance moved on, so the next poster key will be new too.',
					'</div>'
				]);
			}
			else
			{
				learnMidnightTakeDownView.add(
				[
					'<div style="', mnStyle.value, '" class="mb-1">',
						'Their proof is valid for their own key (', proverPublic, '), but the ledger\'s poster is a different key. ',
						'Without your secret there is no way to make a proof that passes. The board is unchanged.',
					'</div>'
				]);
			}

			// Why the proof reveals nothing: a simulator can make transcripts that pass, without any secret,
			// if it is allowed to choose the challenge first. Fiat-Shamir (c = hash of R) stops real provers doing that.

			const simulated = learnMidnightSimulate(poster);

			learnMidnightTakeDownView.add(
			[
				'</div>',
				'<div style="', mnStyle.panel, '" class="w-md-100 mt-2 mb-4">',
					'<h4 class="fw-bold mb-3 mt-1">Step 4 | Why the Proof Reveals Nothing</h4>',
					'<div class="" style="', mnStyle.label, '">A transcript made with no secret at all</div>',
					'<div style="', mnStyle.value, '" class="mb-1">',
						'Pick s and c at random, then set R = s × G − c × poster:<br/>',
						'R = ', simulated.R, '<br/>',
						'c = ', simulated.c, '<br/>',
						's = ', simulated.s,
					'</div>',
					'<div class="mb-1 fw-bold ', (simulated.ok ? 'text-success' : 'text-danger'), '" style="display:flex; align-items:center; gap:8px;">',
						(simulated.ok ? mnStyle.pass : mnStyle.fail), 's × G == R + c × poster: ', (simulated.ok ? 'it balances' : 'it does not balance'),
					'</div>',
					'<div style="', mnStyle.value, '" class="mb-1">',
						'Fake transcripts like this look exactly like real ones, so a real one cannot be carrying anything about the secret: that is zero knowledge. ',
						'It only works when you choose c first. A real proof takes c from a hash of R, so the prover cannot choose it, and only someone who knows the secret can make s fit.',
					'</div>',
				'</div>'
			]);

			learnMidnightTakeDownView.render('#learn-blockchain-midnight-takedown-view');
		}
	},
	{
		name: 'learn-blockchain-midnight-wallet',
		code: function ()
		{
			console.log('Midnight | wallet');

			const network = eos.get(
			{
				scope: 'learn-blockchain-midnight-wallet',
				context: 'network',
				valueDefault: 'mainnet'
			});

			// DApp Connector API v4: wallets add themselves under window.midnight. The keys are not fixed,
			// so look at every entry and keep those with a v4 API and a connect() method.

			const wallets = Object.values(window.midnight || {}).filter(function (wallet)
			{
				return (wallet != undefined && typeof wallet == 'object' && typeof wallet.connect == 'function' &&
					typeof wallet.apiVersion == 'string' && wallet.apiVersion.split('.')[0] == '4');
			});

			if (wallets.length == 0)
			{
				$('#learn-blockchain-midnight-wallet-view').html(
				[
					'<div style="', mnStyle.panel, '" class="w-md-100 mt-2 mb-4">',
						'<h4 class="fw-bold mb-3 mt-1">No Midnight Wallet Found</h4>',
						'<div style="', mnStyle.value, '" class="mb-1">',
							'This browser has no wallet offering the Midnight DApp Connector API v4 (window.midnight). ',
							'Install a Midnight wallet such as Lace, set it up, then reload this page. The example above works without one.',
						'</div>',
					'</div>'
				].join(''));
				return;
			}

			const wallet = wallets[0];

			$('#learn-blockchain-midnight-wallet-view').html('<div class="mt-4" style="font-size: 1rem;">Asking ' + learnMidnightEscape(wallet.name) + ' to connect to ' + learnMidnightEscape(network) + '...</div>');

			wallet.connect(network)
			.then(function (api)
			{
				// Each call asks the wallet for one thing. learnMidnightTry keeps going if a wallet doesn't offer
				// a method (or you decline one), so the rest still shows.
				return Promise.all(
				[
					learnMidnightTry(function () {return api.getConfiguration()}),
					learnMidnightTry(function () {return api.getUnshieldedAddress()}),
					learnMidnightTry(function () {return api.getShieldedAddresses()}),
					learnMidnightTry(function () {return api.getDustAddress()}),
					learnMidnightTry(function () {return api.getUnshieldedBalances()}),
					learnMidnightTry(function () {return api.getShieldedBalances()}),
					learnMidnightTry(function () {return api.getDustBalance()}),
					learnMidnightTry(function () {return api.getTxHistory(0, 10)})
				]);
			})
			.then(function (results)
			{
				const contents =
				{
					configuration: results[0],
					unshieldedAddress: results[1],
					shieldedAddresses: results[2],
					dustAddress: results[3],
					unshieldedBalances: results[4],   // {token type: amount} - public, on the ledger
					shieldedBalances: results[5],     // {token type: amount} - private, only your wallet can see them
					dust: results[6],                 // {balance, cap} in SPECK
					history: results[7]               // [{txHash, txStatus}]
				};

				console.log(contents);

				// NIGHT is the unshielded token whose type is all zeros (nativeToken() in Compact).
				const night = learnMidnightNight(contents.unshieldedBalances);

				$('#learn-blockchain-midnight-wallet-view').html(
				[
					'<div style="', mnStyle.panel, '" class="w-md-100 mt-2 mb-4">',
						'<h4 class="fw-bold mb-3 mt-1">Connected | ', learnMidnightEscape(wallet.name), ' (API ', learnMidnightEscape(wallet.apiVersion), ') · ', learnMidnightEscape(network), '</h4>',

						'<div class="" style="', mnStyle.label, '">NIGHT (unshielded, public: anyone can see this balance)</div>',
						'<div style="font-family:var(--mono, monospace); font-size:1.65rem; font-weight:600; color:var(--d2, #ffa868);" class="mb-1">',
							(night.error ? '' : learnMidnightEscape(learnMidnightUnits(night.amount, 6)) + ' NIGHT'),
						'</div>',
						'<div style="', mnStyle.value, '" class="mb-2">',
							(night.error ? learnMidnightEscape(night.error) : learnMidnightEscape(learnMidnightUnits(night.amount, 0)) + ' STAR (1 NIGHT = 1,000,000 STAR)'),
						'</div>',

						'<div class="" style="', mnStyle.label, '">DUST (shielded, pays fees: generated by holding NIGHT, up to a cap, and decays)</div>',
						learnMidnightDust(contents.dust),

						'<div class="mt-2" style="', mnStyle.label, '">Other unshielded tokens (public · token type, then amount in its smallest unit)</div>',
						learnMidnightTokens(contents.unshieldedBalances, true),

						'<div class="mt-2" style="', mnStyle.label, '">Shielded tokens (private: only your wallet sees these, and this page because you connected · token type, amount)</div>',
						learnMidnightTokens(contents.shieldedBalances, false),

						'<div class="mt-2" style="', mnStyle.label, '">Unshielded address (receives NIGHT and other public tokens)</div>',
						'<div style="', mnStyle.value, '" class="mb-1">', learnMidnightShow(contents.unshieldedAddress, 'unshieldedAddress'), '</div>',
						'<div class="" style="', mnStyle.label, '">Shielded address (receives private tokens)</div>',
						'<div style="', mnStyle.value, '" class="mb-1">', learnMidnightShow(contents.shieldedAddresses, 'shieldedAddress'), '</div>',
						'<div class="" style="', mnStyle.label, '">DUST address (where your NIGHT\'s DUST is generated to)</div>',
						'<div style="', mnStyle.value, '" class="mb-1">', learnMidnightShow(contents.dustAddress, 'dustAddress'), '</div>',

						'<div class="mt-2" style="', mnStyle.label, '">Recent transactions</div>',
						learnMidnightHistory(contents.history),

						'<div class="mt-2" style="', mnStyle.label, '">Configuration (the services the wallet uses)</div>',
						'<pre style="', mnStyle.pre, '" class="mb-1">', learnMidnightEscape(contents.configuration.error ? contents.configuration.error : learnMidnightJSON(contents.configuration.value)), '</pre>',
						'<div style="', mnStyle.value, '" class="mb-1">',
							'Read only: this page asks for nothing to be signed or sent.',
						'</div>',
					'</div>'
				].join(''));
			})
			.catch(function (error)
			{
				console.log(error);
				$('#learn-blockchain-midnight-wallet-view').html(
				[
					'<div style="', mnStyle.panel, '" class="w-md-100 mt-2 mb-4">',
						'<h4 class="fw-bold mb-3 mt-1">Not Connected</h4>',
						'<div style="', mnStyle.value, '" class="mb-1">',
							learnMidnightEscape((error && error.message) ? error.message : String(error)),
							'<br/>If the wallet is set to a different network, choose that network above and try again.',
						'</div>',
					'</div>'
				].join(''));
			});
		}
	}
]);

// ------------------------------------------------------------------------------------------------
// Cryptography (secp256k1 via elliptic.js; SHA-256 via elliptic's hash)
// ------------------------------------------------------------------------------------------------

function learnMidnightReady()
{
	if (mnEC != undefined) {return true}

	if (typeof elliptic == 'undefined')
	{
		$('#learn-blockchain-midnight-view').html('<div class="mt-4 text-danger" style="font-size: 1rem;">The elliptic.js library did not load, so this example cannot run. Check your connection and reload.</div>');
		return false;
	}

	mnEC = new elliptic.ec('secp256k1');
	return true;
}

function learnMidnightBN(hex)
{
	const BN = mnEC.n.constructor;
	return new BN(hex, 16);
}

function learnMidnightHash()
{
	var hash = mnEC.hash();
	for (var i = 0; i < arguments.length; i++) {hash.update(arguments[i], 'hex')}
	return hash.digest('hex');
}

function learnMidnightUTF8Hex(text)
{
	return Array.from(new TextEncoder().encode(text)).map(function (byte) {return byte.toString(16).padStart(2, '0')}).join('');
}

function learnMidnightInstanceHex(instance)
{
	return instance.toString(16).padStart(64, '0');
}

function learnMidnightRandomHex(bytes)
{
	var values = new Uint8Array(bytes);
	crypto.getRandomValues(values);
	return Array.from(values).map(function (byte) {return byte.toString(16).padStart(2, '0')}).join('');
}

function learnMidnightRandomScalar()
{
	var scalar;
	do {scalar = learnMidnightBN(learnMidnightRandomHex(32)).umod(mnEC.n)} while (scalar.isZero());
	return scalar;
}

// Like publicKey(sk, instance) in bboard.compact: a fresh key for each instance of the board.
function learnMidnightInstanceKey(secretHex, instance)
{
	return learnMidnightBN(learnMidnightHash(learnMidnightUTF8Hex('bboard:sk:'), learnMidnightInstanceHex(instance), secretHex)).umod(mnEC.n);
}

function learnMidnightPublicKey(key)
{
	return mnEC.g.mul(key).encode('hex', true);
}

function learnMidnightChallenge(instance, posterHex, RHex)
{
	return learnMidnightBN(learnMidnightHash(learnMidnightUTF8Hex('bboard:takeDown'), learnMidnightInstanceHex(instance), posterHex, RHex)).umod(mnEC.n);
}

// Schnorr proof of knowledge of key, for the public key the prover believes is theirs.
function learnMidnightProve(key, publicHex, instance)
{
	const k = learnMidnightRandomScalar();
	const RHex = mnEC.g.mul(k).encode('hex', true);
	const c = learnMidnightChallenge(instance, publicHex, RHex);
	const s = k.add(c.mul(key)).umod(mnEC.n);

	return {R: RHex, s: s.toString(16, 64)};
}

// The network verifies against the poster on the ledger, not against anything the prover claims.
function learnMidnightVerify(proof, posterHex, instance)
{
	const poster = mnEC.curve.decodePoint(posterHex, 'hex');
	const R = mnEC.curve.decodePoint(proof.R, 'hex');
	const c = learnMidnightChallenge(instance, posterHex, proof.R);
	const left = mnEC.g.mul(learnMidnightBN(proof.s));
	const right = R.add(poster.mul(c));

	return {ok: left.eq(right), c: c.toString(16, 64)};
}

function learnMidnightSimulate(posterHex)
{
	const poster = mnEC.curve.decodePoint(posterHex, 'hex');
	const s = learnMidnightRandomScalar();
	const c = learnMidnightRandomScalar();
	const R = mnEC.g.mul(s).add(poster.mul(c).neg());
	const ok = mnEC.g.mul(s).eq(R.add(poster.mul(c)));

	return {R: R.encode('hex', true), c: c.toString(16, 64), s: s.toString(16, 64), ok: ok};
}

// ------------------------------------------------------------------------------------------------
// Shared
// ------------------------------------------------------------------------------------------------

function learnMidnightLedgerText()
{
	return [
		'state:    ' + mnLedger.state,
		'message:  ' + (mnLedger.message == undefined ? 'none' : 'some("' + mnLedger.message + '")'),
		'instance: ' + mnLedger.instance,
		'poster:   ' + (mnLedger.poster == undefined ? '-' : mnLedger.poster)
	].join('\n');
}

function learnMidnightTakeDownButton()
{
	return [
		'<button type="button" class="btn btn-sm btn-outline-primary text-light entityos-click mb-2"',
			' data-controller="learn-blockchain-midnight-takedown" style="width: 200px;">',
			'Take Down',
		'</button>'
	].join('');
}

function learnMidnightTry(call)
{
	try
	{
		return Promise.resolve(call())
			.then(function (value) {return {value: value}})
			.catch(function (error) {return {error: (error && error.message) ? error.message : String(error)}});
	}
	catch (error)
	{
		// A wallet that doesn't offer the method at all: say so plainly.
		if (error instanceof TypeError && /is not a function/.test(error.message)) {return Promise.resolve({error: 'Not offered by this wallet'})}

		return Promise.resolve({error: (error && error.message) ? error.message : String(error)});
	}
}

function learnMidnightShow(result, key)
{
	if (result.error) {return learnMidnightEscape(result.error)}
	return learnMidnightEscape(result.value && result.value[key] != undefined ? result.value[key] : learnMidnightJSON(result.value));
}

// ------------------------------------------------------------------------------------------------
// Wallet contents
// ------------------------------------------------------------------------------------------------

// Amounts arrive as bigint (whole numbers in the smallest unit). Accept a number or string too, just in case.
function learnMidnightBigInt(value)
{
	try
	{
		if (typeof value == 'bigint') {return value}
		if (typeof value == 'number') {return BigInt(Math.trunc(value))}
		return BigInt(String(value));
	}
	catch (error)
	{
		return undefined;
	}
}

// Smallest unit to whole units, kept exact with BigInt, e.g. learnMidnightUnits(1500000n, 6) = "1.5".
// maxFraction (optional) cuts the decimals shown.
function learnMidnightUnits(value, decimals, maxFraction)
{
	const amount = learnMidnightBigInt(value);
	if (amount == undefined) {return String(value)}

	const negative = (amount < 0n);
	const absolute = (negative ? -amount : amount);
	const scale = 10n ** BigInt(decimals);
	var fraction = (decimals == 0 ? '' : (absolute % scale).toString().padStart(decimals, '0'));

	if (maxFraction != undefined) {fraction = fraction.substr(0, maxFraction)}
	fraction = fraction.replace(/0+$/, '');

	return (negative ? '-' : '') + (absolute / scale).toLocaleString() + (fraction == '' ? '' : '.' + fraction);
}

// NIGHT's token type is all zeros (nativeToken() in Compact).
function learnMidnightIsNight(tokenType)
{
	return /^0+$/.test(String(tokenType));
}

function learnMidnightNight(balancesResult)
{
	if (balancesResult.error) {return {error: balancesResult.error}}

	const balances = balancesResult.value || {};
	const nightType = Object.keys(balances).find(learnMidnightIsNight);

	return {amount: (nightType == undefined ? 0n : balances[nightType])};
}

function learnMidnightShort(text)
{
	text = String(text);
	return (text.length > 20 ? text.substr(0, 10) + '…' + text.substr(-8) : text);
}

function learnMidnightNote(text)
{
	return '<div style="' + mnStyle.value + '" class="mb-1">' + learnMidnightEscape(text) + '</div>';
}

// A list of tokens: type (hover for all of it) and amount in the token's smallest unit.
function learnMidnightTokens(balancesResult, leaveOutNight)
{
	if (balancesResult.error) {return learnMidnightNote(balancesResult.error)}

	const balances = balancesResult.value || {};

	const tokenTypes = Object.keys(balances).filter(function (tokenType)
	{
		return !(leaveOutNight && learnMidnightIsNight(tokenType));
	}).sort();

	if (tokenTypes.length == 0) {return learnMidnightNote('None')}

	return '<pre style="' + mnStyle.pre + '" class="mb-1">' + tokenTypes.map(function (tokenType)
	{
		return '<span title="' + learnMidnightEscape(tokenType) + '">' + learnMidnightEscape(learnMidnightShort(tokenType)) + '</span>  ' +
			learnMidnightEscape(learnMidnightUnits(balances[tokenType], 0));
	}).join('\n') + '</pre>';
}

// DUST: balance and the cap it grows toward, in DUST and SPECK (1 DUST = 10^15 SPECK).
function learnMidnightDust(dustResult)
{
	if (dustResult.error) {return learnMidnightNote(dustResult.error)}

	const balance = learnMidnightBigInt(dustResult.value && dustResult.value.balance);
	const cap = learnMidnightBigInt(dustResult.value && dustResult.value.cap);

	if (balance == undefined || cap == undefined) {return learnMidnightNote(learnMidnightJSON(dustResult.value))}

	const percent = (cap > 0n ? Number((balance * 1000n) / cap) / 10 : 0);

	return [
		'<div style="font-family:var(--mono, monospace); font-size:1.15rem; font-weight:600; color:#fff;" class="mb-1">',
			learnMidnightEscape(learnMidnightUnits(balance, 15, 6)), ' DUST',
			'<span style="font-size:.85rem; font-weight:400; color:#baadab;"> of ', learnMidnightEscape(learnMidnightUnits(cap, 15, 6)), ' cap</span>',
		'</div>',
		'<div style="height:6px; max-width:420px; border-radius:3px; background:rgba(255,255,255,.15);" class="mb-1">',
			'<div style="height:6px; width:', Math.min(percent, 100), '%; border-radius:3px; background:var(--d2, #ffa868);"></div>',
		'</div>',
		learnMidnightNote(learnMidnightUnits(balance, 0) + ' of ' + learnMidnightUnits(cap, 0) + ' SPECK (1 DUST = 10^15 SPECK) · ' + percent + '% of cap')
	].join('');
}

// Recent transactions: hash (hover for all of it), status, and for confirmed/finalized whether each part ran.
function learnMidnightHistory(historyResult)
{
	if (historyResult.error) {return learnMidnightNote(historyResult.error)}

	const entries = (Array.isArray(historyResult.value) ? historyResult.value : []);

	if (entries.length == 0) {return learnMidnightNote('None yet')}

	return '<pre style="' + mnStyle.pre + '" class="mb-1">' + entries.map(function (entry)
	{
		const txStatus = (entry && entry.txStatus) || {};
		const execution = txStatus.executionStatus;   // {segment: "Success" | "Failure"}
		var outcome = '';

		if (execution != undefined && typeof execution == 'object')
		{
			const failed = Object.keys(execution).filter(function (segment) {return execution[segment] != 'Success'});
			outcome = (failed.length == 0 ? ' · success' : ' · failed segment ' + failed.join(', '));
		}

		return '<span title="' + learnMidnightEscape(entry && entry.txHash) + '">' + learnMidnightEscape(learnMidnightShort(entry && entry.txHash)) + '</span>  ' +
			learnMidnightEscape(String(txStatus.status || '?') + outcome);
	}).join('\n') + '</pre>';
}

function learnMidnightJSON(value)
{
	return JSON.stringify(value, function (key, item) {return (typeof item == 'bigint' ? item.toString() : item)}, 2);
}

function learnMidnightEscape(text)
{
	return String(text)
		.replace(/&/g, '&amp;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;')
		.replace(/"/g, '&quot;');
}
