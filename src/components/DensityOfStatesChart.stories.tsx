import type { Meta, StoryObj } from "@storybook/react";
import { DensityOfStatesChart } from "./DensityOfStatesChart";
import { mockDos } from "../demo/mock-data";

const meta = {
  title: "Scientific/Electronic structure/DensityOfStatesChart",
  component: DensityOfStatesChart,
  tags: ["autodocs"],
  args: {
    data: mockDos,
    title: "Density of states (DOS)",
    labels: { densityOfStates: "Density", y: "Energy (eV)" },
    height: 360,
  },
} satisfies Meta<typeof DensityOfStatesChart>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Empty: Story = {
  args: { data: { energy: [], series: [] }, emptyLabel: "No DOS data" },
};
