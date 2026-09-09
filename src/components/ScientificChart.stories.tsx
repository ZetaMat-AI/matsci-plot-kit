import type { Meta, StoryObj } from "@storybook/react";
import { ScientificChart } from "./ScientificChart";
import { mockBandStructure, mockDos } from "../demo/mock-data";

const meta = {
  title: "Scientific/Electronic structure/ScientificChart",
  component: ScientificChart,
  tags: ["autodocs"],
  args: {
    band: mockBandStructure,
    dos: mockDos,
    title: "Band structure + DOS",
    labels: {
      x: "Wave vector",
      y: "Energy (eV)",
      densityOfStates: "Density of states",
      interactionHint: "Drag to zoom, double-click to reset",
    },
    height: 360,
  },
} satisfies Meta<typeof ScientificChart>;

export default meta;
type Story = StoryObj<typeof meta>;

export const BandStructureAndDos: Story = {};

export const BandStructureOnly: Story = {
  args: { dos: null },
};
