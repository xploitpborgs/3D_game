
// ================================================================== EPISODE TWO: "The Ninth Name"
// Every variable from episode one is still set here. `ending` says where episode one left Captain Rusk.
// Twenty-five of the thumbprints on the pay sheet were one man's thumb. He is the ninth name on Farzana's list, and he is alive.

VAR e2_cole = "none"        // hand, radio, asked, none: what you took from him in the first fight
VAR e2_bricks = false
VAR e2_shovel = false
VAR e2_tracks = false
VAR e2_digger = "unmet"     // helped, pressed, silent, unmet
VAR e2_theory = "none"      // sister, self, qasem
VAR e2_leads = 0
VAR e2_first = "none"       // farzana, proof: whoever you reach second, Cole reached first
VAR e2_farzana = "unmet"    // told, forced, letter, taken, unmet
VAR e2_proof = "unmet"      // safe, lost, unmet
VAR e2_nadia = "unmet"      // with, stay, unmet
VAR e2_kiss = false
VAR e2_yusuf = false
VAR e2_sent = false         // two men sent the wrong way by Cole's radio
VAR e2_loud = false
VAR e2_idris = "none"       // trusts, fears
VAR e2_colefate = "none"    // dead, tied, gone
VAR e2_ending = ""

=== function rahim_ally ===
~ return rahim == "truth" && ending != "bought"
=== function ortega_ally ===
~ return treated == "ortega" && ending != "bought"
=== function nadia_warm ===
~ return nadia == "close" && ending != "bought"

// ------------------------------------------------------------------ FOUR WAYS IN
=== e2_open ===
{ ending:
- "exposed": -> e2_open_exposed
- "bought": -> e2_open_bought
- "gone": -> e2_open_gone
- else: -> e2_open_blamed
}

=== e2_open_exposed ===
The guesthouse roof. Your face is on the front page, folded in half, holding down the other papers.
{ nadia == "close":
  NADIA: You talk in your sleep. You were counting. # mood: warm
  RUSK: What did I get to? # mood: tired
  NADIA: Fourteen. Every time. # mood: worried # react: doubt
- else:
  NADIA: I printed fifteen dead, Captain. The gravedigger rang me this morning. He says he buried fourteen. # mood: doubt
  RUSK: Fourteen. # mood: doubt
}
NADIA: They gave Whitaker a week to put his affairs in order. I think he's using it. # mood: worried
Boots on the outside stairs. One man. He isn't trying to be quiet.
-> e2_cole_in

=== e2_open_blamed ===
The yard of the police post. Your hands are tied, and the helicopter that should have taken you to Kabul is late.
{ rahim == "truth":
  RAHIM: The pilot says there is a storm coming. I told him to believe the storm. # mood: sly
  He cuts the cord on your wrists as if he were opening a letter.
- else:
  RAHIM: I don't like you, Captain. But somebody lied to me about the dead, and this time I don't think it was you. # mood: cold
  He cuts the cord, and lets you see how long he thought about it.
}
RAHIM: Fifteen of my men, they told me. I went to pray for them. I counted. There are fourteen. # mood: angry # react: shocked
Across the yard, a man in good sunglasses gets out of a car that has no plates.
-> e2_cole_in

=== e2_open_bought ===
Voss is eating melon off the hood of his car. It's the first Tuesday you've been paid for.
VOSS: Convoy left on time. Forty escorts. Beautiful handwriting. # mood: smirk
RUSK: Is there a reason I'm looking at you this early? # mood: cold
VOSS: R.W. counts, partner. Fifteen dead, we said. The gravedigger's telling everybody he only buried fourteen. # mood: worried # react: doubt
VOSS: So they've sent a man. He's going to want to know how much you like your new job. # mood: sly
-> e2_cole_in

=== e2_open_gone ===
Kamrani's fire. You've been dead for two days, and it's mostly been quiet.
KAMRANI: A man crossed my wall last night. Barefoot. He stood right there and looked at my fire, and then he went back. # mood: doubt
RUSK: Back into Afghanistan? Who does that? # mood: doubt
KAMRANI: I shouted for his name. He told me he didn't have one any more. He told me they had buried it. # mood: worried # react: shocked
KAMRANI: Fifteen of your friend's men died, Captain. My sergeant watched the funeral through his glasses. He counted fourteen. # mood: grim
Something moves in the arch behind him, and it isn't his sergeant.
-> e2_cole_in

=== e2_cole_in ===
# do: e2_cole_in
COLE: Captain Rusk. Name's Cole. I tidy up for the colonel. # mood: smirk
{ ending:
- "exposed": COLE: You had your say in the paper. He'd like you to not have another one. # mood: cold
- "bought": COLE: Colonel's got a new partner. I like to know what a man's made of before I share a road with him. # mood: smirk
- "gone": COLE: You make a real good dead man. I'm only here to make it official. # mood: cold
- else: COLE: Your ride to Kabul got cancelled. I'm your ride now. # mood: cold
}
RUSK: You're going to need more than one of you. # mood: cold
COLE: That's what the last one said. # mood: smirk
# do: e2_fight1
-> DONE

=== e2_fight1_won ===
Cole is on one knee, breathing through his teeth, and still smiling.
{ ending:
- "exposed": NADIA: Eli. Don't. That's exactly what he wants a picture of. # mood: afraid
- "bought": VOSS: Okay! Okay. That's enough. We're all friends here. # mood: afraid
- "gone": KAMRANI: Not here. If he dies on this side, I'm the one with the paperwork. # mood: cold
- else: RAHIM: Not in my yard. I have to wash it. # mood: cold
}
COLE: Well? You've got about five seconds before my knee works again. # timer: 9 # mood: smirk # react: angry
+ [Break his hand]
  ~ e2_cole = "hand"
  You put your boot on it. It makes the sound you'd expect.
  COLE: …Okay. Okay. I'm going to remember which hand. # mood: rage
  # note: Cole will fight you one-handed.
+ [Take his radio]
  ~ e2_cole = "radio"
  RUSK: I'll hang on to this. # mood: cold
  COLE: Nobody on it wants to talk to you, Captain. # mood: disgust
  # note: You can hear Cole's men now.
+ [Ask him who's looking for the fourteenth grave]
  ~ e2_cole = "asked"
  RUSK: You didn't come for me. You came because somebody can count. # mood: doubt
  COLE: Fifteenth man's got something the colonel needs back. Funny thing is, it's attached to him. # mood: sly # react: doubt
  # clue: Cole: the missing man "has something the colonel needs, and it's attached to him."
  # note: Cole talks when he thinks he's clever.
+ [Say nothing # silent]
  You hold his eye until he's the one who looks away.
  COLE: Huh. They said you were a paper-signer. # mood: doubt
  # note: Cole is taking you seriously now.
- He's up, and gone, holding his side. A car starts somewhere below.
# do: e2_cole_out
{ ending:
- "exposed": NADIA: Go to the burial ground. North, behind the mosque. Find out who isn't there. # mood: worried
- "bought": VOSS: Find the fifteenth man before he does. We'd rather he was ours. Burial ground's behind the mosque. # mood: worried
- "gone": KAMRANI: The dead are behind the mosque, on your side. Go and count them yourself. # mood: grim
- else: RAHIM: The burial ground is north, behind the mosque. Go and count. I'll tell the pilot you were never here. # mood: grim
}
# clue: Fifteen men were reported dead. Only fourteen were buried.
-> DONE

// ------------------------------------------------------------------ THE BURIAL GROUND
=== e2_digger_talk ===
{ e2_digger == "helped" || e2_digger == "pressed":
  DIGGER: You have my number, Captain. Fourteen. # mood: tired
  -> DONE
}
{ e2_digger == "silent":
  DIGGER: Still here. Good. Most of you leave after the photograph. # mood: tired
- else:
  DIGGER: You're standing on somebody's feet. # mood: cold
}
DIGGER: Fifteen stones they paid me for. I dig, I wash, I count. It is not a complicated profession. # mood: tired
DIGGER: Number nine came wrapped already, and very heavy. "Don't open it," they said. So of course I opened it. # timer: 14 # mood: sly
+ [Help him set the stone straight]
  ~ e2_digger = "helped"
  You put your rifle down and take the other end of it. Neither of you says anything until it stands.
  DIGGER: …Someone comes at night. She leaves bread at number nine. You don't leave bread for a man who's dead. # mood: warm # react: shocked
  # clue: The gravedigger: a woman leaves bread at the ninth grave at night.
  # note: The gravedigger will remember that you helped.
+ [Press him: "Who paid you?"]
  ~ e2_digger = "pressed"
  RUSK: Who paid for the stones? # mood: angry
  DIGGER: An American with two good hands and no eyes. Glasses, like a fly. He paid for fifteen and asked for a receipt. # mood: afraid
  # clue: The gravedigger was paid by Cole, who asked for a receipt for fifteen.
+ [Say nothing # silent]
  ~ e2_digger = "silent"
  He nods, as if that were the right answer.
  DIGGER: Look at nine. Then look at your own hands. # mood: tired
- -> DONE

=== e2_bricks_find ===
{ e2_bricks:
  Bricks, wrapped in a sheet. Each one is stamped with the same mark.
  -> DONE
}
~ e2_bricks = true
The ninth grave is open. Inside the shroud there's no man. There are bricks: forty kilos of them, packed as carefully as a body.
RUSK: Sand in the medicine. Bricks in the coffin. Somebody really likes the weight to be right. # mood: angry
Every brick has a crescent stamped in it, and they are still a little warm. Nobody's bought bricks in this town for a year.
# clue: The ninth grave was filled with fresh bricks, stamped with a crescent. Somebody has lit the old kilns.
-> DONE

=== e2_shovel_find ===
{ e2_shovel:
  Blue paint, and chalk.
  -> DONE
}
~ e2_shovel = true
A shovel, pushed under the thorns where you'd only find it if you were looking for somewhere to push a shovel.
There's blue paint on the handle. And in the grain of the wood, where a hand would hold it, white dust. Chalk.
RUSK: Who digs a grave with chalk on their hands? # mood: doubt
# clue: The shovel by the ninth grave has blue paint and chalk on the handle.
-> DONE

=== e2_tracks_find ===
{ e2_tracks:
  Bare feet, and small shoes beside them.
  -> DONE
}
~ e2_tracks = true
Two people walked away from here. One was barefoot and dragging his left leg. The other had small shoes, and walked close enough to hold him up.
They stop at the road. Then only the small shoes come back.
# clue: A wounded, barefoot man was walked away from the burial ground by someone small.
-> DONE

=== e2_theory_talk ===
{ rahim_ally():
  RAHIM: { ending == "gone": They told me you were dead. I was about to start on your stone. | So, Captain. You're the one who reads papers. } What happened here? # mood: { ending == "gone": warm | doubt }
- else:
  Nine is on the stone. Farzana's brother was the ninth name on her list. So what happened here?
}
Bricks. Chalk. Two pairs of feet. # timer: 20
+ [His sister dug him out, and she's hiding him]
  ~ e2_theory = "sister"
  RUSK: Chalk, blue paint, small shoes. His sister's a schoolteacher with a blue door. She filled the grave so that nobody would look for him. # mood: grim # react: shocked
  # note: You worked it out.
  # clue: Farzana buried bricks so that nobody would look for her brother, Idris.
+ [He faked his own death and ran]
  ~ e2_theory = "self"
  RUSK: He knew the ambush was coming. He got out, and he let the others drive into it. # mood: cold
  # note: You've decided that the ninth man is a traitor.
  # clue: Your theory: the ninth man knew about the ambush, and ran.
+ [Qasem's men took him alive]
  ~ e2_theory = "qasem"
  RUSK: Somebody wanted one of them breathing. For questions. # mood: worried
  # note: You think that he's a prisoner.
  # clue: Your theory: Qasem's men took the ninth man alive.
+ [Say nothing # silent]
  You don't know. You say so, by not saying anything.
  # note: You're going in blind.
- RADIO: All units, weather. Dust front from the west, one hour. Everything's grounded.
{ e2_cole == "radio": COLE: …two stops. The teacher, and whoever's got the pay records. Do the near one first. # do: e2_overheard }
{ farzana == "pressed" || farzana == "taken" || farzana == "promised" || farzana == "refused" || farzana == "unmet": There are two places to go before that storm arrives: the house with the blue door, and whatever is left of the proof. }
{ saved:
- "mirwais": # clue: Two leads before the storm: Farzana (blue door), and Mirwais, who remembers the books (the tea house, by the bazaar).
- "ledger": # clue: Two leads before the storm: Farzana (blue door), and Qasem's ledger (Nadia has it, on the guesthouse roof).
- else: # clue: Two leads before the storm: Farzana (blue door), and what's left in Qasem's burnt office.
}
You won't be the only one going. Whoever you reach second, you'll reach after Cole.
# do: e2_open_leads
-> DONE

// ------------------------------------------------------------------ LEAD: THE BLUE DOOR
=== e2_farzana_talk ===
{ e2_farzana != "unmet":
  FARZANA: Go, before the road disappears. # mood: worried
  -> DONE
}
{ farzana:
- "promised": FARZANA: You kept my name out of it. I looked for it in every line. It wasn't there. # mood: warm
- "refused": FARZANA: The soldier who told me to burn it. I didn't. I'm glad you're not dead. # mood: warm
- "taken": FARZANA: They kept me for one night, in the dark. Then your fire came, and they all ran, and nobody remembered to lock the door. # mood: cold # react: sad
- else: FARZANA: You never came to my door, Captain. Everybody else did. # mood: cold
}
FARZANA: And now you're here, looking at my shoes. # mood: worried
{ e2_theory:
- "sister": RUSK: You buried bricks. It was a good job. The chalk gave you away. # mood: warm # react: afraid
- "self": RUSK: Your brother knew about the ambush. He ran, and fourteen men didn't. # mood: angry # react: rage
- "qasem": RUSK: I think Qasem's people have got your brother. I think he's alive. # mood: worried # react: doubt
- else: RUSK: There's nobody in the ninth grave, ma'am. # mood: worried # react: afraid
}
{ e2_theory == "self": FARZANA: He crawled for two kilometres with a bullet in his leg. Do not tell me who ran. # mood: rage # react: hurt }
{ e2_theory == "qasem": FARZANA: …Yes. Perhaps. I hope that you find him. # mood: sly }
FARZANA: There's an American going from house to house. If he finds Idris, there will be a man in that grave after all. So tell me why I should tell you. # timer: 16 # mood: afraid
+ {e2_theory == "sister" || farzana == "promised"} [Tell her: "Because I can get him out"]
  ~ e2_farzana = "told"
  RUSK: Because I'm the only one looking for him who doesn't need him dead. # mood: warm
  FARZANA: The brick kilns, south of the town. I light the fire so the smoke looks like work. # mood: afraid
  # clue: Idris is alive. He's hiding in the brick kilns, south of town.
  # note: Farzana is trusting you with her brother.
+ [Make her tell you]
  ~ e2_farzana = "forced"
  RUSK: I don't have time to be nice about this. Cole won't even try. # mood: angry
  FARZANA: You sound just like him. …The kilns. South of the town. God forgive me. # mood: disgust # react: hurt
  # clue: Idris is alive. He's hiding in the brick kilns, south of town.
  # note: Farzana gave him up because she was afraid of you.
+ [Show her your own thumb]
  ~ e2_farzana = "told"
  You hold it up. There's still ink in it, from the pay sheets.
  RUSK: Mine's on every page as well. I'd like to know whose is next to it. # mood: sad # react: shocked
  FARZANA: …He did it for the school. Twenty dollars a month, so that I could keep a roof on it. He never asked what it was for. # mood: sad # react: shocked
  FARZANA: The kilns. South of the town. Be kind to him. He already knows. # mood: sad
  # clue: The thumb on the pay sheets belongs to Idris: twenty-five prints a month, for twenty dollars.
  # clue: He's hiding in the brick kilns, south of town.
  # note: Farzana has told you everything.
+ [Say nothing # silent]
  ~ e2_farzana = "told"
  You wait. It's the only honest thing you've got.
  FARZANA: The kilns. South of the town. I'm so tired of being the only one who knows. # mood: tired
  # clue: Idris is alive. He's hiding in the brick kilns, south of town.
- -> e2_spend

=== e2_house_empty ===
{ e2_farzana != "unmet":
  The lesson is still on the wall.
  -> DONE
}
{ e2_first == "proof":
  ~ e2_farzana = "taken"
  Nobody answers the blue door, and the lock's been broken. Her shoes are on the step, side by side. She wouldn't have left without her shoes.
  RUSK: No. No, no. # mood: shocked
  On the wall, in chalk, there's a lesson for the little ones. A is for apple. K is for kiln. Somebody has drawn a line under the K, very hard, very fast.
  # clue: Cole took Farzana. She left you a message: the brick kilns, south of town.
  # note: You were an hour too late.
- else:
  ~ e2_farzana = "letter"
  She left town the night you took her list. There's a letter on the mat, and it has your rank on it.
  "You people always take. So take this. He is at the kilns. If you hurt him, I will teach every child in this province to spell your name."
  RUSK: Fair enough. # mood: sad
  # clue: Farzana's letter: her brother Idris is alive, in the brick kilns south of town.
}
-> e2_spend

// ------------------------------------------------------------------ LEAD: THE PROOF
=== e2_proof_talk ===
{ e2_proof != "unmet":
  { saved == "mirwais": MIRWAIS: Eleven months. I have them all. # mood: tired | There's nothing else here. }
  -> DONE
}
{ saved:
- "mirwais": -> e2_proof_mirwais
- "ledger": -> e2_proof_ledger
- else: -> e2_proof_ashes
}

=== e2_proof_mirwais ===
{ e2_first == "farzana":
  ~ e2_proof = "lost"
  Mirwais is sitting very straight. He has one good eye, and three fingers that he's holding with the other hand.
  MIRWAIS: The man with the glasses was here. I told him I've forgotten it. All of it. # mood: pain # react: angry
  RUSK: Have you? # mood: sad
  MIRWAIS: Captain, I have never forgotten a number in my life. But I have forgotten these. Please. Please let me have forgotten them. # mood: afraid
  # clue: Cole reached Mirwais first. He won't testify now.
  # note: You were an hour too late.
- else:
  ~ e2_proof = "safe"
  MIRWAIS: Third Company. Twenty-five thumbs at three hundred dollars. One line below it: "I., for his thumb, twenty." Every month, on the second. # mood: grim
  RUSK: "I." Idris. Somebody paid him twenty dollars to be twenty-five men. # mood: shocked
  MIRWAIS: And the cheque that paid for it was signed "R.W." I can draw you the signature. It has a little tail on it. Like a cat. # mood: doubt # react: doubt
  He draws it on a tea bill. The hand is neat, and round. It doesn't look like a soldier's.
  # clue: Mirwais: Idris was paid $20 a month for his thumb. The cheques were signed "R.W.", in neat, round writing.
  # note: Mirwais is hidden where Cole won't look.
}
-> e2_spend

=== e2_proof_ledger ===
{ e2_first == "farzana":
  ~ e2_proof = "lost"
  The table's on its side. Nadia is sitting on the floor with a cloth against her head, and she's furious.
  NADIA: He asked nicely first. Then he took the ledger. I got one page. I had it down my shirt. # mood: angry # react: worried
  RUSK: Are you all right? # mood: worried
  NADIA: I'm going to spell his name right in the headline. That's how all right I am. # mood: rage
  # clue: Cole took the ledger from Nadia. One page is left, with the signature "R.W." in neat, round writing.
  # note: You were an hour too late.
- else:
  ~ e2_proof = "safe"
  NADIA: Look at this. Every month, on the second. Twenty-five men at three hundred dollars. And right under it: "I., for his thumb, twenty." # mood: shocked
  RUSK: "I." Idris. Somebody paid him twenty dollars to be twenty-five men. # mood: shocked
  NADIA: And here's R.W. Funny. I've seen Whitaker's signature on a hundred press releases. This is neat. It's round. He writes like he's stabbing something. # mood: doubt # react: doubt
  # clue: The ledger: Idris was paid $20 a month for his thumb. The cheques were signed "R.W.", in neat, round writing.
  # note: Nadia is photographing every page.
}
-> e2_spend

=== e2_proof_ashes ===
{ e2_first == "farzana":
  ~ e2_proof = "lost"
  Somebody's been through the ashes with a rake. There's a square hole in the floor where a cash box used to be.
  RUSK: He's tidy. I'll give him that. # mood: angry
  One scrap is caught under the desk. A corner of a cheque, and a signature: "R.W.", in neat, round writing.
  # clue: Cole emptied Qasem's cash box. A scrap is left, signed "R.W." in neat, round writing.
  # note: You were an hour too late.
- else:
  ~ e2_proof = "safe"
  Under the desk the floor sounds wrong. There's a cash box, scorched shut. You open it with the butt of your rifle.
  Eleven receipts. "I., for his thumb, twenty dollars." And eleven cheque stubs, signed "R.W.", in neat, round writing.
  RUSK: "I." Idris. Somebody paid him twenty dollars to be twenty-five men. # mood: shocked
  # clue: From Qasem's cash box: Idris was paid $20 a month for his thumb. The cheques were signed "R.W.", in neat, round writing.
  # note: You have proof again.
}
-> e2_spend

=== e2_spend ===
~ e2_leads += 1
{ e2_leads == 1:
  { e2_farzana == "unmet":
    ~ e2_first = "proof"
  - else:
    ~ e2_first = "farzana"
  }
  # do: e2_dust
  The wind's picked up. To the west, there isn't a horizon any more.
- else:
  RADIO: Eli. It's Nadia. You can't walk in this, and you can't see in it either. Guesthouse door. Now.
  # do: e2_storm
}
-> DONE

// ------------------------------------------------------------------ THE DOORWAY
=== e2_nadia_talk ===
{ e2_nadia != "unmet":
  NADIA: { e2_nadia == "with": I'm right behind you. Go. | South. Keep the wind on your right cheek. } # mood: worried
  -> DONE
}
The doorway of the guesthouse. The street is gone. There's only orange, and the noise.
{ nadia_warm():
  NADIA: You've got half the desert in your hair. # mood: warm
  She brushes it out, slowly, as if there were time for that.
- else:
  { ending == "bought":
    NADIA: I don't talk to Mister Voss's partners. I'm making an exception because one of them might be about to do something decent. # mood: cold
  - else:
    { nadia == "cold": NADIA: You told me to leave town. I want you to notice how well that went. # mood: smirk | NADIA: You look terrible. Come in out of it. # mood: warm }
  }
}
RUSK: He's at the kilns. The ninth man. It's his thumb, Nadia. All twenty-five of them. # mood: grim
NADIA: Then he's not a witness. He's the evidence. If he puts that thumb on a page in front of my camera, nobody can bury it again. # mood: shocked
NADIA: So I'm coming. # mood: grim
RUSK: Cole's going to be there. # mood: worried
NADIA: I didn't say it was a good idea. # timer: 16 # mood: smirk
+ [Take her with you]
  ~ e2_nadia = "with"
  RUSK: Stay behind me. If I say run, you run. # mood: worried
  NADIA: If you say run, I'll be filming it. # mood: smile
  # note: Nadia is coming. So is her camera.
+ {nadia_warm()} [Kiss her]
  ~ e2_nadia = "with"
  ~ e2_kiss = true
  The wind slams the door shut behind you both, and for a while that's the only thing that anybody hears.
  # do: e2_fade
  Later. The lamp's burned down. The wind has dropped from a scream to a moan, and she's looking for her other boot.
  NADIA: You were going to ask me to stay here. # mood: warm
  RUSK: I was. # mood: warm
  NADIA: Bad luck. # mood: smile
  # note: Nadia is coming. So is her camera.
+ [Make her stay]
  ~ e2_nadia = "stay"
  RUSK: If we both go, and it goes wrong, then nobody's left who knows. # mood: sad
  NADIA: That's a good argument. I hate it. # mood: angry
  # note: Nadia is safe. Her camera's with her.
+ [Say nothing # silent]
  ~ e2_nadia = "with"
  You look at the door. When you look back, she's already got her scarf over her face.
  NADIA: I'll take that as a yes. # mood: smirk
  # note: Nadia is coming. So is her camera.
- { ortega_ally(): ORTEGA: Captain? It's Ortega. They told me to stay in bed, so I stole a crutch and a rifle. I'm on the ridge over the kilns. You've got one less man on the roof than you did a minute ago. # mood: smile # do: e2_ortega }
{ rahim_ally(): RAHIM: I'm at the end of the street. I can't see my own hand. It's perfect. # mood: smirk # do: e2_rahim }
NADIA: The kilns are due south. Follow the wall, then the smoke. # mood: worried
# do: e2_open_kiln
-> DONE

// ------------------------------------------------------------------ THE KILNS, FROM OUTSIDE
=== e2_yusuf_talk ===
{ e2_yusuf:
  YUSUF: Go. The wind won't last. # mood: worried
  -> DONE
}
~ e2_yusuf = true
A man steps out of the dust with his hands open. He's in new boots, and he's walking with a stick.
YUSUF: Captain. You put a bandage on me when your own man was bleeding. I think about it every time that I stand up. # mood: warm # react: shocked
YUSUF: They hired me to stack bricks. So I've told two of them that the boy ran to the river. They believed me. I have a very honest face. # mood: sly
# do: e2_thin
# note: Yusuf has paid you back.
-> DONE

=== e2_radio_use ===
{ e2_sent:
  Nobody's answering any more.
  -> DONE
}
~ e2_sent = true
You've still got Cole's radio. You hold it a little too far from your mouth, and talk through your teeth.
RUSK: He's out. He's heading for the river. Two of you, move. # mood: smirk
RADIO: Copy. Moving.
Two shapes jog past you into the orange, close enough to touch.
# do: e2_thin
# note: Cole will wonder who said that.
-> DONE

// ------------------------------------------------------------------ THE NINTH MAN
=== e2_kiln ===
Heat, first. Then a small lamp. Then a man against the back wall with a brick in each hand, because that's all there was.
{ e2_loud:
  IDRIS: I heard it! I heard them shooting! Get back! Get back, I'll throw it! # mood: afraid
- else:
  IDRIS: Don't. Please. I'll throw it. # mood: afraid
}
RUSK: Idris. My name is Rusk. # mood: warm
IDRIS: I know your name. It's next to mine. I put my thumb down, and it was there already, every time. Certified correct. # mood: sad # react: hurt
{ e2_farzana:
- "taken": IDRIS: They've got my sister. They said if I come out they'll let her go. I've been trying to come out for an hour. # mood: afraid # react: shocked
- "letter": IDRIS: Farzana said you'd come. She said I should hit you once, for her. # mood: tired
- else: IDRIS: Did Farzana send you? Is she angry? # mood: worried
}
IDRIS: A lady at the bank said that it was only paper. Twenty dollars, for one thumb, twenty-five times. I thought… who gets hurt by paper? # timer: 18 # mood: sad
+ ["Fourteen men did. So did you"]
  ~ e2_idris = "fears"
  RUSK: Fourteen men in a field, Idris. That's who. # mood: cold
  IDRIS: I know. I was in the truck. I was sitting next to them. # mood: hurt # react: sad
  # note: Idris won't forgive himself. You didn't help.
+ ["I signed it. I never asked either"]
  ~ e2_idris = "trusts"
  RUSK: I had a desk and a pen and a good light, and I didn't ask. You were hungry. That's the difference between us. # mood: sad # react: shocked
  He puts down one of the bricks.
  # note: Idris believes you.
+ ["What lady at the bank?"]
  ~ e2_idris = "trusts"
  RUSK: What lady? # mood: doubt
  IDRIS: American. Grey hair, very kind. She asked how my sister's school was. She had a pen with a little gold cap. # mood: doubt # react: doubt
  # clue: Idris was recruited by an American woman at the bank. Grey hair. A pen with a gold cap.
  # note: Idris remembers more than he knows.
+ [Say nothing # silent]
  ~ e2_idris = "trusts"
  You sit down on the floor, across from him, with your rifle behind you. After a while he puts down the bricks.
  # note: Idris believes you.
- COLE: This is real touching. # mood: smirk
# do: e2_cole_kiln
{ e2_farzana == "taken": COLE: The teacher's fine. She bites. She's outside, in the car, and she stays fine as long as I walk out of here with him. # mood: smirk # react: rage }
{ e2_sent: COLE: Nice trick with the radio. I've got two men standing in a river. # mood: angry }
{ e2_cole == "hand": COLE: You owe me a hand, Captain. # mood: rage | COLE: Step away from the boy. I only need the one part of him. # mood: cold }
{ zalmay == "spared":
  There's somebody behind him. Somebody big. You know those shoulders: they've been around your neck.
  ZALMAY: You said "run," American. I ran. Then I thought about it. # mood: sly # react: shocked
}
# do: e2_fight2
-> DONE

=== e2_fight2_won ===
{ zalmay == "spared":
  Zalmay lets go of Cole's collar, and Cole folds up onto the floor.
  ZALMAY: Now it's even. I don't like you any better. # mood: smirk # react: warm
- else:
  Cole's on the floor with brick dust in his mouth, and this time he isn't smiling.
}
COLE: You think it stops with me? I've got a daughter in Tampa. I just work here. # timer: 9 # mood: pain # react: cold
+ [Finish it]
  ~ e2_colefate = "dead"
  ~ kills += 1
  You do it. Idris makes a small sound, and turns his face to the wall.
  # do: e2_cole_dies
  # note: Idris saw that.
+ [Tie him up]
  ~ e2_colefate = "tied"
  ~ spared += 1
  RUSK: You're going to do something new, Cole. You're going to testify. # mood: cold
  # note: Cole's alive. He knows a lot of names.
+ [Let him walk]
  ~ e2_colefate = "gone"
  ~ spared += 1
  RUSK: Go to Tampa. # mood: tired
  He looks for the trick in it, and doesn't find one.
  # do: e2_cole_walks
  # note: Cole owes you, and he hates it.
+ [Say nothing # silent]
  ~ e2_colefate = "tied"
  You use his own belt.
  # note: Cole's alive.
- { e2_farzana == "taken": FARZANA: Idris! # mood: afraid # do: e2_sister }
{ e2_farzana == "taken": IDRIS: You came without your shoes. # mood: sad }
Headlights swing across the bricks. One car. One door. He's come by himself, and he hasn't bothered to take his cap off.
# do: e2_colonel_in
-> DONE

// ------------------------------------------------------------------ THE COLONEL
=== e2_colonel ===
COLONEL: Eli. Look at the state of you. # mood: tired
RUSK: Colonel. # mood: cold
{ ending:
- "exposed": COLONEL: Three countries. My mother-in-law read it to me over the phone. # mood: smirk
- "blamed": COLONEL: I put your name on that charge sheet myself. I want you to know I did it with a heavy heart, and a good pen. # mood: sad # react: angry
- "bought": COLONEL: You told Voss that I was getting a new partner. I had to sit down. I hadn't known I had an old one. # mood: doubt # react: doubt
- "gone": COLONEL: I wrote your mother a letter. It was a good letter. I'd like it back. # mood: sad # react: hurt
}
RUSK: A third for Qasem. A third for Voss. A third for R.W. # mood: angry
COLONEL: Robert Whitaker. Yes. It's what everybody says. I've let them say it for a year. # mood: tired
{ e2_proof == "safe":
  RUSK: The writing's wrong. It's neat, and it's round. You write like you're stabbing something. # mood: doubt # react: shocked
  COLONEL: …You always were a better clerk than a soldier. # mood: sad
- else:
  COLONEL: Did you ever look at the signature, Eli? Really look at it? No. You sign things. You don't read them. # mood: sad # react: doubt
}
COLONEL: I found out in January. I've been tidying up after it ever since. You do that, for some people. You'd do it for her. # mood: sad # react: shocked
COLONEL: That boy's thumb is the only thing in the world that ties a real person to those sheets. Give him to me. # mood: grim
{ ending:
- "exposed": COLONEL: And the story becomes a mix-up. You keep your pension, and your friend keeps her visa. # mood: cold
- "bought": COLONEL: And you can keep your third. God help you, you can keep mine. # mood: cold
- "gone": COLONEL: And you stay dead, with a house by the sea to do it in. # mood: cold
- else: COLONEL: And twenty-five counts turn into none. You go home. Tomorrow. # mood: cold
}
{ e2_idris == "trusts": IDRIS: Captain? # mood: afraid | IDRIS: He's going to do it. I would. # mood: tired }
Everybody in the room is looking at you. # timer: 22
+ {e2_nadia == "with"} [Put his thumb in front of Nadia's camera]
  ~ e2_ending = "witness"
  -> e2_end_witness
+ {rahim_ally()} [Hand him to Rahim: "Arrest him. Protect him"]
  ~ e2_ending = "law"
  -> e2_end_law
+ [Stand in the way, and let Idris run]
  ~ e2_ending = "run"
  -> e2_end_run
+ [Give Idris to the colonel]
  ~ e2_ending = "traded"
  -> e2_end_traded
+ [Say nothing # silent]
  ~ e2_ending = "traded"
  You don't answer. In the end, that's an answer. It always has been.
  -> e2_end_traded

=== e2_end_witness ===
RUSK: Nadia. Are we rolling? # mood: grim
NADIA: Since the car door. # mood: smile # react: warm
{ e2_idris == "trusts":
  Idris looks at his thumb as if it belonged to somebody else. Then he presses it to the page, twenty-five times, and he says a name with every one.
- else:
  Idris does it with his eyes shut. Twenty-five times. He doesn't say anything at all.
}
{ e2_proof == "safe":
  She lays it next to the old sheet. It's the same thumb. There's nothing left to argue about.
- else:
  There's nothing left to lay it next to. Half the world will believe it. The other half will call it an actor.
}
COLONEL: You don't know what you've done. You don't know who you've done it to. # mood: sad
# do: e2_colonel_out
-> e2_phone

=== e2_end_law ===
RUSK: Captain Daryab. This man would like to be arrested. # mood: grim
RAHIM: Idris, son of Karim. You're charged with being twenty-five people. # mood: warm
{ e2_idris == "trusts": IDRIS: Will there be a judge? A real one? # mood: worried | IDRIS: Good. # mood: tired }
RAHIM: There will be a cell with one key, and I'll be sleeping on it. Colonel. You're in my country, in my town, in my way. # mood: cold
{ e2_proof == "safe": The file goes in the same cell as the man. For the first time in a year, somebody has both. | He has the man, and no file. A thumb with nothing to compare it to. It'll have to do. }
# do: e2_colonel_out
-> e2_phone

=== e2_end_run ===
RUSK: Idris. Behind you, there's a gap where the chimney goes. # mood: grim
You hear bricks move. You don't turn around, and neither does the gun you've got on the colonel.
COLONEL: I'm not going to shoot you, Eli. I'm too tired. But the next one they send won't be. # mood: sad
{ e2_farzana == "taken" || e2_farzana == "letter": By the time the dust settles there are two sets of footprints going west. One's barefoot. So is the other one. | By the time the dust settles there's one set of footprints, going west. }
{ kamrani == "traded" || kamrani == "refused": KAMRANI: Two in one week. I should open a hotel. # mood: smirk }
Nobody can use him now. Nobody can hurt him. The page has still got a thumb on it, and no name.
# do: e2_colonel_out
-> e2_phone

=== e2_end_traded ===
{ e2_idris == "trusts":
  IDRIS: You said that you didn't ask, either. I thought that meant that you'd learned. # mood: hurt # react: sad
- else:
  IDRIS: It's all right. It's only paper. # mood: sad # react: hurt
}
He walks out to the car by himself. He's still barefoot.
{ e2_farzana == "taken": Farzana doesn't scream. She looks at you the way she'd look at a sum, and she remembers the answer. }
{ e2_nadia == "with": NADIA: I got all of that, Eli. I want you to know that I got all of it. # mood: hurt }
{ rahim_ally(): RAHIM: The fifteenth. You found him for them. # mood: disgust }
COLONEL: Thank you, son. Go home. # mood: sad
# do: e2_colonel_out
-> e2_phone

=== e2_phone ===
The storm goes out like a lamp. In the quiet, a phone's ringing. It's Cole's. # do: e2_calm
You let it ring four times.
RUTH: Captain Rusk? This is Ruth Whitaker. I run Halvorsen Logistics.
RUTH: I understand that you've been looking for my initials.
{ e2_ending == "traded": RUTH: You've been so very reasonable tonight. I think we ought to meet. | RUTH: You've met my husband. He's a sentimental man. I'm not. }
RUSK: … # mood: shocked
# do: ending2
-> DONE
