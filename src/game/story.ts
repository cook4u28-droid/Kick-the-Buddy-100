import { DialogueSpeaker } from './types';

export interface StoryBeatLine {
  speaker: DialogueSpeaker;
  speakerName: string;
  text: string;
}

const LEVEL_DIALOGUES: Record<number, StoryBeatLine[]> = {
  1: [
    {
      speaker: 'princess_buddy',
      speakerName: 'Princess Buddy',
      text: 'Help! Buddy, I need you to save the world! Dark monsters are marching toward my castle!',
    },
    {
      speaker: 'buddy',
      speakerName: 'Buddy',
      text: "Hold on, Princess! We're heading to the Princess Castle right now!",
    },
  ],
  2: [
    {
      speaker: 'princess_buddy',
      speakerName: 'Princess Buddy',
      text: 'Thank goodness you reached the Princess Castle! I need you to save the world!',
    },
    {
      speaker: 'princess_buddy',
      speakerName: 'Princess Buddy',
      text: 'Mojo Jojo and The Devil opened a dark lava rift downstairs beneath the castle!',
    },
    {
      speaker: 'buddy',
      speakerName: 'Buddy',
      text: "Don't worry, Princess! Nobody messes with our world while we're stitched together!",
    },
  ],
  5: [
    {
      speaker: 'princess_buddy',
      speakerName: 'Princess Buddy',
      text: 'Watch out for the castle guards and smash the ? blocks for power-ups!',
    },
  ],
  10: [
    {
      speaker: 'princess_buddy',
      speakerName: 'Princess Buddy',
      text: 'A giant castle warden blocks the hall! Stomp its head or kick it down!',
    },
  ],
  15: [
    {
      speaker: 'princess_buddy',
      speakerName: 'Princess Buddy',
      text: 'This is the final hall of the Princess Castle! Below these stairs lies the Downstairs Dark Lava Dimension!',
    },
    {
      speaker: 'buddy',
      speakerName: 'Buddy',
      text: "We'll clear the Dark Lava Castle, march into Hell World, and stop Mojo Jojo and The Devil!",
    },
  ],
  16: [
    {
      speaker: 'buddy',
      speakerName: 'Buddy',
      text: 'Whoa... this Downstairs Dimension is a dark lava castle! Watch your step over the magma pits!',
    },
    {
      speaker: 'princess_buddy',
      speakerName: 'Princess Buddy',
      text: 'Be brave! Keep pushing through the Lava Castle toward Level 50!',
    },
  ],
  30: [
    {
      speaker: 'mojo_jojo',
      speakerName: 'Mojo Jojo',
      text: 'Mwahaha! You will never survive the Downstairs Lava Dimension to reach my Hell World!',
    },
  ],
  49: [
    {
      speaker: 'princess_buddy',
      speakerName: 'Princess Buddy',
      text: 'Just ahead is Hell World at Level 50! Mojo Jojo is waiting down there—stay strong!',
    },
  ],
  50: [
    {
      speaker: 'mojo_jojo',
      speakerName: 'Mojo Jojo',
      text: 'Welcome to HELL WORLD! It is I, Mojo Jojo, commander of the infernal dimension!',
    },
    {
      speaker: 'mojo_jojo',
      speakerName: 'Mojo Jojo',
      text: 'The Devil and I shall never let a stitched ragdoll save the world! Face me!',
    },
    {
      speaker: 'buddy',
      speakerName: 'Buddy',
      text: "We're taking you down first, Mojo Jojo, then we're coming for The Devil!",
    },
  ],
  60: [
    {
      speaker: 'mojo_jojo',
      speakerName: 'Mojo Jojo',
      text: 'Still kicking in Hell World?! My armored minions and I will stop you right here!',
    },
  ],
  75: [
    {
      speaker: 'princess_buddy',
      speakerName: 'Princess Buddy',
      text: "You're halfway through Hell World! Keep saving the world—we believe in you!",
    },
  ],
  90: [
    {
      speaker: 'mojo_jojo',
      speakerName: 'Mojo Jojo',
      text: 'Curses! This is my final stand in Hell World before The Devil awakens at Level 95!',
    },
  ],
  95: [
    {
      speaker: 'devil',
      speakerName: 'The Devil',
      text: 'SO YOU DEFEATED MOJO JOJO... NOW YOU ENTER MY SANCTUM, LITTLE BUDDY!',
    },
    {
      speaker: 'princess_buddy',
      speakerName: 'Princess Buddy',
      text: "It's The Devil! Levels 95 to 100 are the final battle to save our world!",
    },
  ],
  98: [
    {
      speaker: 'devil',
      speakerName: 'The Devil',
      text: 'THE FLAMES OF HELL GROW HOTTER! NONE CAN DEFEAT THE DEVIL!',
    },
  ],
  100: [
    {
      speaker: 'devil',
      speakerName: 'The Devil',
      text: 'LEVEL 100! FACE THE LORD OF HELL AT FULL POWER AND BURN!',
    },
    {
      speaker: 'princess_buddy',
      speakerName: 'Princess Buddy',
      text: 'This is it! Defeat The Devil right now and save the entire world!',
    },
    {
      speaker: 'buddy',
      speakerName: 'Buddy',
      text: 'Time to kick The Devil out of this dimension—for the Princess and the world!',
    },
  ],
};

export function getDialogueForLevel(level: number): StoryBeatLine[] | null {
  if (LEVEL_DIALOGUES[level]) {
    return LEVEL_DIALOGUES[level];
  }
  // Ambient periodic story reminders so every zone feels alive
  if (level >= 3 && level <= 14 && level % 4 === 0) {
    return [
      {
        speaker: 'princess_buddy',
        speakerName: 'Princess Buddy',
        text: `Castle Hall ${level}: Please keep going, Buddy! I need you to save the world!`,
      },
    ];
  }
  if (level >= 20 && level <= 48 && level % 10 === 0) {
    return [
      {
        speaker: 'buddy',
        speakerName: 'Buddy',
        text: `Dark Lava Castle Level ${level}! Only ${50 - level} levels until Hell World!`,
      },
    ];
  }
  if (level >= 55 && level <= 94 && level % 10 === 0) {
    return [
      {
        speaker: 'mojo_jojo',
        speakerName: 'Mojo Jojo',
        text: 'Hell World belongs to Mojo Jojo and The Devil! Turn back while you still have respawns!',
      },
    ];
  }
  if (level >= 96 && level <= 99) {
    return [
      {
        speaker: 'devil',
        speakerName: 'The Devil',
        text: `YOU DARE STEP CLOSER TO LEVEL 100? FACE MY WRATH ON STAGE ${level}!`,
      },
    ];
  }
  return null;
}
