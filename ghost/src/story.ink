// GHOST COMPANY - mission one: "Forty Men"
//
// Everything anyone says, and every consequence, lives in this file.
//   NAME: text        a spoken line      text with no name = narration
//   # do: thing       tells the game to do something (see `actions` in main.js)
//   # timer: 8        the choice that follows must be made in 8 seconds
//   [... # silent]    the choice taken if the timer runs out
//   # note: text      "X will remember that" style message
//   # clue: text      adds an entry to the journal

VAR first = "none"          // killed, spared, ran: the man in the opening fight
VAR treated = "none"        // ortega, yusuf, none
VAR yusuf = "alive"         // alive, dead, shot
VAR manifest = false
VAR intel = false
VAR toll = "none"           // paid, bluff, fight, around
VAR rahim = "unmet"         // truth, lie, unmet
VAR farzana = "unmet"       // promised, pressed, refused, taken, unmet
VAR voss = "unmet"          // taken, recorded, refused, gone, unmet
VAR kamrani = "unmet"       // traded, refused, gone, unmet
VAR nadia = "unmet"         // close, trusted, cold, unmet
VAR leads = 0               // Farzana, Voss and Kamrani each cost daylight
VAR gate = "none"           // open, shut, none
VAR depot = "none"          // talk, quiet, loud
VAR qasem = "fled"          // fled, dead
VAR zalmay = "none"         // spared, dead, none
VAR saved = "none"          // ledger, mirwais, none
VAR town_afraid = false
VAR kills = 0
VAR spared = 0
VAR rahim_hurt = false
VAR ending = ""

-> DONE

=== function proof ===
~ temp p = 0
{ manifest: 
  ~ p += 1
}
{ intel:
  ~ p += 1
}
{ farzana == "promised" || farzana == "pressed":
  ~ p += 1
}
{ voss == "recorded":
  ~ p += 2
}
{ voss == "taken":
  ~ p -= 2
}
{ kamrani == "traded":
  ~ p += 1
}
{ saved == "ledger" || saved == "mirwais":
  ~ p += 2
}
~ return p

// ------------------------------------------------------------------ THE OPENING
=== opening ===
He goes down on his knees in the dust. His rifle is an arm's length away, and he's looking at it.
AMBUSHER: American… please… I have a mother. # timer: 8
+ [Shoot him]
  ~ first = "killed"
  ~ kills += 1
  RUSK: So did they. # do: first_dead
  # note: Ortega saw that.
+ [Knock him out]
  ~ first = "spared"
  ~ spared += 1
  RUSK: Then go home to her. When you wake up. # do: first_out
  # note: You left one alive.
+ [Say nothing # silent]
  ~ first = "ran"
  You wait one second too long. He's up, and running for the rocks. # do: first_run
  # note: He'll tell them about you.
- Across the road, somebody else has seen you.
-> DONE

// ------------------------------------------------------------------ THE CONVOY
=== ortega ===
{ treated == "ortega":
  ORTEGA: Go on, sir. I'm not running anywhere.
  -> DONE
}
{ treated == "yusuf":
  ORTEGA: You used it on him. Just… go do your job, sir.
  -> DONE
}
ORTEGA: Captain Rusk?
{ first == "killed": ORTEGA: That one by the truck. He was on his knees, sir. }
{ first == "spared": ORTEGA: You let that one live. I don't know if I'd have managed it. }
{ first == "ran": ORTEGA: One of them got past you. He's going to be talking to somebody by now. }
ORTEGA: They were waiting. They let the first truck go by. They knew which one we were in.
RUSK: Don't talk. Let me see the leg.
ORTEGA: There's one of theirs behind the tanker. He's hit worse than me. We've got the one dressing, sir. One.
+ [Use the dressing on Ortega]
  ~ treated = "ortega"
  RUSK: Hold still. This is going to hurt.
  ORTEGA: Medevac's forty minutes. I can shoot from here. Go find out who sold us. # do: heal_ortega
  # note: Ortega will keep his leg.
  -> DONE
+ [Ask who knew the route]
  ORTEGA: You. Me. Colonel Whitaker. And whoever cuts the fuel passes at the depot.
  ORTEGA: Forty Afghan soldiers were meant to be riding with us, sir. I counted fifteen.
  # clue: Ortega counted 15 Afghan soldiers on the convoy. The orders said 40.
  -> ortega
+ [Look at the other man first]
  RUSK: Keep pressure on it. I'm coming back.
  -> DONE
+ [Say nothing # silent]
  ORTEGA: Sir? …You're looking at him, aren't you.
  -> DONE

=== yusuf_talk ===
{ yusuf != "alive":
  He's gone.
  -> DONE
}
{ treated == "yusuf":
  YUSUF: "Pomegranate." Say it at the gate. Then we are even.
  -> DONE
}
{ treated == "ortega":
  YUSUF: You gave it to him. I would do the same.
  He closes his eyes and doesn't open them again. # do: yusuf_dies
  ~ yusuf = "dead"
  -> DONE
}
A man of about twenty-five, in new boots. Somebody paid for those boots this week.
YUSUF: Don't shoot. Please. I drove a truck. That's all. They said stop the convoy, scare them, take the fuel.
+ [Use your only dressing on him]
  ~ treated = "yusuf"
  RUSK: You're going to live. And you're going to tell me who "they" is.
  YUSUF: Zalmay. He works for Haji Qasem, at the fuel depot. The word for the gate is "pomegranate." # do: heal_yusuf
  # clue: Yusuf gave up the depot's gate word: "pomegranate."
  # note: Ortega saw who you saved.
  -> DONE
+ [Demand a name before you help]
  RUSK: Name first.
  YUSUF: Zalmay! Zalmay, at the depot. Now help me. Please.
  # clue: The ambush was ordered by Zalmay, who works at Haji Qasem's fuel depot.
  -> yusuf_talk
+ [Walk away]
  YUSUF: Captain! Captain!
  -> DONE
+ [Say nothing # silent]
  YUSUF: Why do you look at me like that? Do something. Please!
  -> DONE

=== manifest_find ===
{ manifest:
  Forty names. Your signature.
  -> DONE
}
A steel document box, thrown clear of the fire.
Pay sheets for Third Company, Afghan Border Force. Forty names, forty thumbprints. Twenty-five of the prints are the same thumb.
At the bottom, for eleven months running: Certified correct, Capt. E. Rusk.
RUSK: I signed these. I signed every one of them.
~ manifest = true
# clue: Pay sheets: 40 names, but 25 share one thumbprint. You certified them for 11 months.
# do: take_manifest
-> DONE

=== intel_find ===
{ intel:
  Sand, in boxes marked as medicine.
  -> DONE
}
The crates are stencilled MEDICAL and 7.62mm. You lever one open. Sand. You open another. Sand.
The driver's route brief is still clipped to the lid. Threat level: LOW. Under it, in the carbon copy, you can still read what was there before somebody retyped it: AMBUSH LIKELY. DO NOT TRAVEL.
RUSK: We were escorting sand. And somebody made sure we came.
~ intel = true
# clue: The supplies were sand, and the route brief was retyped: "ambush likely" became "low threat."
# do: take_intel
-> DONE

=== leave_convoy ===
ORTEGA: Captain. Town's down the road. Captain Daryab's at the police post, it was his company. He's going to ask you about the sheets.
{ treated == "none":
  ORTEGA: And sir? I'm still bleeding here.
}
-> DONE

// ------------------------------------------------------------------ THE CHECKPOINT
=== checkpoint ===
GUARD: Stop there. Road tax. Two hundred dollars.
RUSK: This is a government road.
GUARD: The government is in Kabul. Haji Qasem is here. # timer: 9
+ [Pay him]
  ~ toll = "paid"
  He counts it slowly. Behind him, the other one takes your picture with his phone.
  GUARD: Welcome, friend of Haji Qasem.
  # clue: You paid Qasem's men at the checkpoint. They photographed it.
  # note: Qasem's men think you can be bought.
  # do: checkpoint_open
  -> DONE
+ [Bluff: "There's a drone over your head"]
  ~ toll = "bluff"
  RUSK: Forty minutes ago somebody burned my convoy. There's a drone up there looking for whoever did it. Smile at it.
  He looks up. He can't help it.
  GUARD: …Go. Go!
  # note: They'll be asking the depot about that drone.
  # do: checkpoint_open
  -> DONE
+ [Raise your rifle]
  ~ toll = "fight"
  RUSK: Move away from the barrier.
  GUARD: Wrong answer, American.
  # do: checkpoint_fight
  -> DONE
+ [Say nothing # silent]
  ~ toll = "bluff"
  You just look at him. The wind moves the barrier. Neither of you blinks.
  GUARD: …You are crazy. Go through.
  # note: Your silence rattled him.
  # do: checkpoint_open
  -> DONE

// ------------------------------------------------------------------ RAHIM
=== rahim_talk ===
{ rahim == "truth": -> rahim_again }
{ rahim == "lie": -> rahim_again }
RAHIM: Eli. You're alive. Fifteen of mine are not.
{ first == "killed": RAHIM: Your corporal was on the radio. He says you shot a man who was kneeling. I would like to hear he was mistaken. }
{ town_afraid: RAHIM: And you shot your way into my town. Everyone heard. Doors are locked now that were open this morning. }
RAHIM: Your army says forty died. I had fifteen men. So who signed for the other twenty-five? # timer: 12
+ [Tell him the truth: "I did"]
  ~ rahim = "truth"
  RUSK: I did. Eleven months. They put the sheets in front of me and I never came out here to count.
  RAHIM: …I buried a man this morning whose family got nothing, because a ghost was paid in his place.
  RAHIM: You could have lied. Most would. I'll come with you to the depot. Not for you. For the fifteen.
  # note: Rahim will fight beside you.
  # do: rahim_joins
+ [Lie: "I don't know"]
  ~ rahim = "lie"
  RUSK: Somebody at headquarters. I'm looking into it.
  RAHIM: Somebody. Yes. It is always somebody.
  # note: Rahim knows you're hiding something.
+ [Say nothing # silent]
  ~ rahim = "lie"
  He watches you not answer.
  RAHIM: I see.
  # note: Rahim took your silence as an answer.
- RAHIM: Qasem's depot is south-east of town. That's where the money goes. But walk in there with nothing and you'll walk out with nothing.
RAHIM: Three people know pieces of this. Farzana, the schoolteacher, in the house with the blue door. An American, Voss, by the bazaar. And across the border wall, an Iranian officer called Kamrani.
RAHIM: Every shot you fire in this district, somebody pays for later. Usually not you.
RAHIM: You have daylight for two of them. Whoever you don't reach, Qasem will.
# clue: Three leads, daylight for two: Farzana (blue door), Voss (bazaar), Kamrani (through the border wall, west).
# do: open_leads
-> DONE

=== rahim_again ===
{ rahim == "truth":
  RAHIM: { leads < 2: I'll follow when you go to the depot. Use the light while you have it. | It's dark enough. I'm ready when you are. }
- else:
  RAHIM: When you decide to tell me the truth, Captain, I'll be here.
}
-> DONE

// ------------------------------------------------------------------ LEAD: FARZANA
=== farzana_talk ===
{ farzana == "promised" || farzana == "pressed" || farzana == "refused":
  FARZANA: You have what you came for. Please don't stand at my door.
  -> DONE
}
{ toll == "fight":
  FARZANA: You are the one who was shooting on the road. My students are under their desks.
- else:
  FARZANA: You're the captain whose name is on the papers. I wondered when you would come.
}
FARZANA: I taught those boys to write. When they enlisted, they signed their real names, and I kept a list. Fifteen names. My brother's is the ninth.
{ town_afraid:
  FARZANA: And today there was shooting, and tonight they'll go from door to door asking who let you in. So don't promise me anything.
- else:
  FARZANA: If this list leaves my house, Qasem will know whose hand wrote it.
}
FARZANA: So. What are you, Captain? # timer: 14
+ {not town_afraid} [Promise to keep her name out of it]
  ~ farzana = "promised"
  RUSK: Nobody will ever hear your name from me.
  FARZANA: Men have promised me things in four languages. …Take it. Bring it to someone who reads.
  # clue: Farzana's list: the 15 soldiers who were real. You promised to protect her name.
  # note: Farzana is trusting you with her life.
+ [Take the list; the dead matter more]
  ~ farzana = "pressed"
  RUSK: Fifteen men are dead, ma'am. I need that list.
  FARZANA: And when I am the sixteenth? Take it, then. You people always do.
  # clue: Farzana's list: the 15 soldiers who were real. You took it without promising anything.
  # note: Farzana will leave town tonight.
+ [Leave the list with her]
  ~ farzana = "refused"
  RUSK: Burn it. Stay alive. I'll find another way.
  FARZANA: …You're a strange sort of soldier.
  # note: Farzana will remember that.
+ [Say nothing # silent]
  ~ farzana = "refused"
  She waits. You can't find a sentence that isn't a lie.
  FARZANA: At least you didn't pretend. Go, before somebody sees you at my door.
  # note: Farzana noticed what you didn't say.
- -> spend_light

// ------------------------------------------------------------------ LEAD: VOSS
=== voss_talk ===
{ voss != "unmet":
  VOSS: Pleasure doing business, Captain.
  -> DONE
}
VOSS: Dale Voss, Halvorsen Logistics. I move your fuel. Sorry about your trucks. Truly.
RUSK: You don't look sorry.
VOSS: I look tired. You know what it costs to keep a road open out here? You pay the man who'd otherwise close it. Everybody's boss knows. Yours does.
VOSS: Forty thousand, in the bag. And decent armour, because that vest is a joke. You go home a hero. The sheets go in a fire. # timer: 12
+ [Take the money and the armour]
  ~ voss = "taken"
  RUSK: Put it in the truck.
  VOSS: There he is. See? Not a hard conversation.
  # do: armour
  # clue: You took $40,000 and body armour from Voss. He will have kept a record.
  # note: Voss owns a piece of you now.
+ [Play along, and record him on your radio]
  ~ voss = "recorded"
  You thumb the transmit key down and leave it there.
  RUSK: Say it again. How much, and what for?
  VOSS: Forty thousand dollars, Captain, to forget twenty-five men who never existed.
  # do: armour
  # clue: A recording of Voss offering you $40,000 to bury the ghost soldiers.
  # note: Voss will find out. Eventually.
+ [Refuse]
  ~ voss = "refused"
  RUSK: Fifteen of them existed.
  VOSS: That's a shame. That's a real shame. Drive safe, Captain.
  # note: Voss is making a phone call.
+ [Say nothing # silent]
  ~ voss = "refused"
  You leave the bag where it is.
  VOSS: Strong, silent type. They bury a lot of those.
  # note: Voss is making a phone call.
- -> spend_light

// ------------------------------------------------------------------ LEAD: KAMRANI (Iran)
=== kamrani_talk ===
{ kamrani != "unmet":
  KAMRANI: You were never here. Neither was I.
  -> DONE
}
KAMRANI: That is far enough. You are standing in Iran, Captain. If my sergeant sees you, this becomes a very different evening.
RUSK: Then why are you alone?
KAMRANI: Because the fuel your country buys is sold in mine. I seized a tanker last month. My colonel gave it back. I think we have the same problem, in different uniforms.
KAMRANI: I'll give you the tanker numbers. You give me the convoy times, so I can stop the next one. # timer: 12
+ [Trade with him]
  ~ kamrani = "traded"
  RUSK: Tuesdays. Always before dawn.
  KAMRANI: Tanker 7-1-9. It's in the depot now. And the east wall has a hole in it: that's how the drivers steal from the thief.
  # clue: From Kamrani: stolen tanker 719 is at the depot, and there's a hole in the depot's east wall.
  # note: You gave convoy times to an Iranian officer. On paper, that's treason.
+ [Refuse to give him anything]
  ~ kamrani = "refused"
  RUSK: I can't give you that. You know I can't.
  KAMRANI: No. I hoped you were a worse soldier. …The east wall. There's a hole in it. That one is free.
  # clue: Kamrani told you about a hole in the depot's east wall.
  # note: Kamrani respects you.
+ [Say nothing # silent]
  ~ kamrani = "refused"
  KAMRANI: You're thinking about who is listening. Good. …There is a hole in the east wall of the depot. Go home, Captain.
  # clue: Kamrani told you about a hole in the depot's east wall.
- -> spend_light

=== spend_light ===
~ leads += 1
# do: daylight
{ leads >= 2:
  { farzana == "unmet":
    ~ farzana = "taken"
    Somewhere in town a door breaks. By the time the dogs stop barking, the schoolteacher is gone.
    # clue: You ran out of daylight. Qasem's men took Farzana.
    # do: lose_farzana
  }
  { voss == "unmet":
    ~ voss = "gone"
    A white car pulls out of the bazaar with its lights off. Voss is leaving town.
    # clue: You ran out of daylight. Voss has gone.
    # do: lose_voss
  }
  { kamrani == "unmet":
    ~ kamrani = "gone"
    Far to the west, a lamp on the old fort goes out. Kamrani has stopped waiting.
    # clue: You ran out of daylight. Kamrani has gone back.
    # do: lose_kamrani
  }
  RADIO: Rusk? It's Nadia Karim. The reporter you keep not calling back. I'm on the guesthouse roof. Come up before you do something stupid.
  # do: open_nadia
- else:
  The sun is lower. There's time for one more.
}
-> DONE

// ------------------------------------------------------------------ NADIA
=== nadia_talk ===
{ nadia != "unmet":
  NADIA: { nadia == "close": Come back, Eli. That's not a request. | Go. I'll be on this frequency. }
  -> DONE
}
The roof of the guesthouse. Two plastic chairs, one lamp, and the whole town going blue underneath you.
NADIA: Eight months I've been writing about Third Company. Eight months you've been "unavailable for comment."
RUSK: I'm available now.
NADIA: You're shaking.
RUSK: It's been a long day.
NADIA: Sit down before you fall off my roof.
She pours two glasses of tea and doesn't give you yours. She waits for you to reach for it. # timer: 15
+ [Tell her everything]
  RUSK: It's my signature, Nadia. On all of it.
  NADIA: I know. I've known since March. I wanted to see if you'd say it.
  She lets go of the glass, but not of your hand.
  -> nadia_close
+ [Keep it professional]
  ~ nadia = "trusted"
  RUSK: If I get you proof tonight, can you print it?
  NADIA: If it's real, I can have it in three countries by morning. Bring me the ledger, or bring me someone who kept it.
  # clue: Nadia Karim can publish the story if you bring real proof.
  # note: Nadia is waiting for your call.
  -> nadia_end
+ [Warn her off]
  ~ nadia = "cold"
  RUSK: Get out of town. Tonight. You're a name on the same list I'm on.
  NADIA: And who do you call when you've got the proof, Eli? Your colonel?
  # note: Nadia thinks you don't trust her.
  -> nadia_end
+ [Say nothing # silent]
  ~ nadia = "trusted"
  You drink the tea. She lets you.
  NADIA: You don't have to say it. But I can't print a silence. Bring me the ledger, or someone who kept it.
  # clue: Nadia Karim can publish the story if you bring real proof.
  # note: Nadia knows you're hiding something.
  -> nadia_end

=== nadia_close ===
Below, a generator coughs and dies, and the lamp goes with it. Neither of you moves to fix it.
NADIA: You're going to that depot. And you might not come back from it.
RUSK: That's the general idea.
NADIA: Then stop being careful with me for five minutes. # timer: 12
+ [Kiss her]
  ~ nadia = "close"
  She's already there. Tea goes over the edge of the table and nobody looks at it.
  # do: fade
  Later. The stars are out, your jacket is around her shoulders, and the depot lights have come on across the plain.
  NADIA: Bring me the ledger, or bring me someone who kept it. And bring me you. In that order, if anyone asks.
  # clue: Nadia Karim can publish the story if you bring real proof. She wants you back, too.
  # note: Nadia will remember tonight.
+ ["If I start, I won't go"]
  ~ nadia = "close"
  RUSK: If I start, I won't go.
  She rests her forehead against yours for exactly one breath.
  NADIA: Then you'll have to come back and finish the sentence.
  # clue: Nadia Karim can publish the story if you bring real proof. She wants you back, too.
  # note: Nadia will be waiting.
+ [Say nothing # silent]
  ~ nadia = "trusted"
  The moment sits there between you, and then it's gone. She straightens the cups.
  NADIA: Right. The ledger, then. Or someone who kept it.
  # clue: Nadia Karim can publish the story if you bring real proof.
- -> nadia_end

=== nadia_end ===
NADIA: South-east. Follow the pipes.
# do: open_depot
-> DONE

// ------------------------------------------------------------------ THE DEPOT
=== gate_talk ===
{ gate == "open":
  GATE GUARD: The office is at the back. Don't touch anything.
  -> DONE
}
{ first == "ran": GATE GUARD: You… my cousin came back from the road with no rifle. He said there was a tall American with no helmet. }
GATE GUARD: Closed. Go away. # timer: 14
+ {treated == "yusuf"} ["Pomegranate"]
  GATE GUARD: …Who gave you that? Never mind. Haji is in the office. Keep your gun down.
  -> gate_opens
+ {voss == "taken" || voss == "recorded"} ["Voss sent me"]
  GATE GUARD: The American with the bag? He said you were sensible. Go. Office, at the back.
  -> gate_opens
+ {toll == "paid"} ["We've met. I pay my road tax"]
  He finds your picture on his phone and grins.
  GATE GUARD: The polite one! Haji will want tea with you. Office, at the back.
  -> gate_opens
+ {kamrani == "traded"} ["Ask Qasem about tanker 719"]
  He says the number into his radio. The radio says nothing for a long time.
  GATE GUARD: Haji says come. He says come very slowly.
  -> gate_opens
+ ["US Army. Open it"]
  GATE GUARD: No army here. Only you.
  You hear a safety click off behind the wall.
  ~ gate = "shut"
  # note: The gate knows you're here now.
  # do: gate_alert
  -> DONE
+ [Walk away # silent]
  GATE GUARD: Good. Smart.
  -> DONE

=== gate_opens ===
~ gate = "open"
~ depot = "talk"
# do: gate_open
# note: You're inside. Fire a shot and that changes.
-> DONE

=== office ===
{ depot == "none":
  ~ depot = "quiet"
}
Diesel. It's on the floor, on the walls, soaked into the paper. Somebody was already planning to burn this place.
{ depot == "loud":
  QASEM: So much noise. You could have knocked.
}
{ depot == "quiet":
  QASEM: Nobody heard you. My men should be ashamed.
}
{ depot == "talk":
  QASEM: Captain Rusk. Come in, come in. Don't smoke.
}
A young man is tied to the pipe behind the desk. In front of him, a green ledger as thick as a brick.
QASEM: Mirwais kept my books. Very honest. Too honest.
-> office_q

=== office_q ===
QASEM: { office_q > 1: Well? | Ask me what you came to ask. }
* ["Who else was paid?"]
  QASEM: I took a third. Mister Voss took a third. And the last third I never met. I only knew his initials. R.W.
  RUSK: Robert Whitaker.
  QASEM: You said it, not me.
  # clue: Qasem says a third of the money went to "R.W." Your commander is Colonel Robert Whitaker.
  -> office_q
* ["Why kill the fifteen?"]
  QASEM: Because an inspector was coming to count forty. It is easier to explain forty dead men than fifteen living ones.
  # clue: The ambush was meant to hide the ghosts: 40 "dead" can't be counted.
  -> office_q
+ ["Untie him. You're coming with me"]
  QASEM: No, Captain. Zalmay?
  -> ambushed
+ [Say nothing # silent]
  QASEM: No more questions? Then we are done. Zalmay?
  -> ambushed
+ [Shoot Qasem]
  ~ qasem = "dead"
  One shot. He sits down as if he were tired. Everything he knew goes with him.
  # do: qasem_shot
  -> ambushed

=== ambushed ===
The door behind you opens. An arm like a tow cable closes around your neck, and your rifle goes skidding across the floor.
ZALMAY: Hello, American.
# do: duel
-> DONE

=== duel_won ===
Zalmay is on his knees. The lamp is on its side, and the floor is starting to burn.
{ qasem == "fled": Through the back door you hear Qasem's car start. }
{ first == "spared": ZALMAY: One of my men woke up by your trucks today. He says you let him live. I called him a liar. }
{ first == "killed": ZALMAY: I heard about the man at the trucks. On his knees, like this. So I know what comes now. }
ZALMAY: Do it. Or don't. But the fire won't wait for you. # timer: 7
+ [Finish him]
  ~ zalmay = "dead"
  ~ kills += 1
  You do it. It takes less time than you'll spend remembering it.
+ [Leave him the door]
  ~ zalmay = "spared"
  RUSK: Run.
  He looks at you as if you'd spoken a language he used to know. Then he runs.
  # note: Zalmay will remember that.
+ [Hesitate # silent]
  ~ zalmay = "spared"
  You hesitate. He doesn't. He's out of the door before the smoke closes.
- MIRWAIS: Please! Please, the rope!
The ledger is on the desk. Mirwais is on the pipe. The fire is between them, and you have seconds.
# do: fire
-> DONE

=== took_ledger ===
~ saved = "ledger"
You get the ledger. When you turn around there is only smoke where Mirwais was.
# clue: You have Qasem's ledger. Mirwais died in the fire.
# do: escape
-> DONE

=== took_mirwais ===
~ saved = "mirwais"
You cut the rope and drag him out through the smoke. Behind you, eleven months of proof goes up in about four seconds.
MIRWAIS: I remember it. All of it. I'm good with numbers. I'm very good with numbers.
# clue: Mirwais is alive and willing to testify. The ledger burned.
# do: escape
-> DONE

=== took_none ===
~ saved = "none"
The roof decides for you. You make it out. Nothing else does.
# clue: The ledger and Mirwais were both lost in the fire.
# do: escape
-> DONE

// ------------------------------------------------------------------ THE CALL
=== radio ===
The depot burns behind you. Your radio has been talking for a while.
{ rahim == "lie" && manifest:
  RAHIM: I went back to the convoy, Captain. I found the box you opened. I know whose name is on the sheets.
}
{ rahim == "truth":
  RAHIM: { rahim_hurt: He's holding his side, and grinning. } Fifteen men are watching what you do next.
}
WHITAKER: Rusk, this is Colonel Whitaker. Outstanding work. Bring whatever you've found straight to me. Nobody else. That's an order.
{ nadia == "unmet" || nadia == "cold":
  And there's another number, on a card you nearly threw away.
- else:
  NADIA: Eli. I'm here. Tell me you've got something.
}
Two radios. One choice. # timer: 20
+ [Obey: take it to Colonel Whitaker]
  ~ ending = "blamed"
  -> end_blamed
+ [Give Nadia everything]
  { proof() >= 4:
    ~ ending = "exposed"
    -> end_exposed
  - else:
    ~ ending = "blamed"
    -> end_thin
  }
+ [Call Voss: "What's my third worth?"]
  ~ ending = "bought"
  -> end_bought
+ {kamrani == "traded" || kamrani == "refused"} [Drop the radio and walk to the border]
  ~ ending = "gone"
  -> end_gone
+ [Say nothing # silent]
  You let them both talk until the batteries go. In the morning, somebody comes to collect you anyway.
  ~ ending = "blamed"
  -> end_blamed

=== end_exposed ===
You read it to her by the light of the fire. She types without interrupting.
{ kills > 6: There's a second story underneath it, about how many people you shot to get the first one. You read that one twice. }
{ farzana == "pressed": One of the names on the list is in Farzana's handwriting. It's in the photograph. You notice too late. }
By morning it's on the front page in three countries. By noon, Colonel Whitaker is "assisting with an inquiry."
{ nadia == "close": NADIA: You came back. | NADIA: You're going to need a lawyer, Captain. I know a good one. }
{ voss == "recorded": They play the recording of Voss on every channel. He hears it in a departure lounge. }
RUSK: They'll come for me too. It's my signature.
NADIA: Yes. But now everybody's reading the whole page.
# do: ending exposed
-> DONE

=== end_blamed ===
Whitaker meets you alone, which should have told you something.
WHITAKER: You did the right thing, son.
He puts what you've brought into the back of his car. You never see it again.
{ rahim == "truth": RAHIM: He didn't know about the copy I made. Be patient, my friend. We are not finished. }
At 0600 two military policemen wake you. The charge is payroll fraud: twenty-five counts, eleven months, your signature on every page.
{ voss == "taken": They already have a photograph of the money. }
{ kamrani == "traded": They already have a recording from the border. The word they use is treason. }
# do: ending blamed
-> DONE

=== end_thin ===
You tell her all of it. She's quiet for too long.
NADIA: I believe you. But { voss == "taken": Voss has already sent my editor a picture of you with a bag of money. | believing isn't printing. I need more than your word. }
She runs what she can. A paragraph, page nine. Whitaker reads it over breakfast and picks up the phone.
At 0600 two military policemen wake you. The charge is payroll fraud: twenty-five counts, your signature on every page.
# do: ending blamed
-> DONE

=== end_bought ===
VOSS: I had a feeling about you.
RUSK: { qasem == "dead": Qasem's chair is empty. | Qasem's finished. He ran. } The road still needs somebody.
VOSS: And the colonel?
RUSK: Tell R.W. he's getting a new partner.
{ rahim == "truth": Rahim is close enough to hear it. He takes the patch off his sleeve, puts it in your hand, and walks away. }
{ nadia == "close": The other radio says your name once, and then it's switched off. }
On Tuesday, before dawn, a convoy leaves on time. Forty soldiers are listed as its escort. You sign the sheet.
# do: ending bought
-> DONE

=== end_gone ===
You leave both radios talking to each other in the sand.
It's four kilometres to the wall. Nobody shoots. Maybe nobody's looking. Maybe somebody is, and lets you go.
KAMRANI: I said you were never here.
RUSK: I'd like to go on not being here.
{ kamrani == "traded": KAMRANI: A man who gives me Tuesdays can have a bed. For a while. | KAMRANI: You wouldn't sell me your convoys to save your life. So I believe you. Come. }
Behind you, in Afghanistan, they're already writing you down as dead. That makes forty-one.
# do: ending gone
-> DONE
