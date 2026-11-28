/**
 * Every picture the website shows.
 *
 * The files in this folder are imported below, which makes them part of the application itself:
 *  - they are compiled into every build, in demo mode or not;
 *  - the build stops with an error if a file is missing or renamed;
 *  - each picture's width and height are read from the file, so replacing a picture only needs
 *    the new file saved under the same name.
 *
 * To add a picture: save the file here, add two lines below, and use it as <Image src={IMG.name} alt="..." />.
 */
import headerLogo from "./header-logo.svg";
import aboutLogo from "./about-logo.svg";
import homeBackground from "./home-background.svg";
import pageHeaderBackground from "./page-header-background.svg";
import learners from "./learners.svg";
import foundationPartner from "./foundation-partner.svg";
import wattPartner from "./watt-partner.svg";
import bonjourBanner from "./bonjour-banner.svg";
import wattEschoolBanner from "./watt-eschool-banner.svg";
import bronzeMembership from "./bronze-membership.svg";
import affiliateMembership from "./affiliate-membership.svg";
import volunteerCommunity from "./volunteer-community.svg";
import volunteerLearning from "./volunteer-learning.svg";
import volunteerTraining from "./volunteer-training.svg";

export const IMG = {
  headerLogo,
  aboutLogo,
  homeBackground,
  pageHeaderBackground,
  learners,
  foundationPartner,
  wattPartner,
  bonjourBanner,
  wattEschoolBanner,
  bronzeMembership,
  affiliateMembership,
  volunteerCommunity,
  volunteerLearning,
  volunteerTraining,
} as const;
