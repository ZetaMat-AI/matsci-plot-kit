import type { Meta, StoryObj } from "@storybook/react";
import { PhononBandChart } from "./PhononBandChart";
import { normalizePhononData } from "../data/scientific";

const phonon = normalizePhononData({
  frequencies: Array.from({ length: 6 }, (_, band) =>
    Array.from({ length: 81 }, (_, index) => 0.4 + band * 2.4 + Math.abs(Math.sin(index / 13 + band)) * (band + 1)),
  ),
  labels: ["Γ", "M", "K", "Γ"],
});

const meta = {
  title: "Scientific/Phonons/PhononBandChart",
  component: PhononBandChart,
  tags: ["autodocs"],
  args: {
    data: phonon,
    title: "Phonon band structure",
    height: 340,
  },
} satisfies Meta<typeof PhononBandChart>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
